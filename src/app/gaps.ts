// Data-quality report over the cache (concept gaps plan, PR C): interior gaps, rows that stop early, revenue empty while
// net income is reported, the aliases in use and odd columns. Pure rules; scripts/data-gaps.ts writes docs/data-gaps.md
import { CON, extractRows, FILL_CON, REVENUE_FILL_BY_TICKER } from '../concepts';
import { detectPrimaryCurrency, normalizeFacts } from '../data-utils';
import { proc } from './process';

export type RowGaps = { empty: boolean; interior: string[]; stopsAt: string | null; last: string | null };

const YEAR = /^\d{4}$/;

/** Gaps of one row of the annual columns: only fiscal-year labels count, any other label is an odd column. */
export function rowGaps(points: ReadonlyArray<{ label: string; value: number | null; nm?: string }>): RowGaps {
  const years = points.filter((point) => YEAR.test(point.label));
  const has = years.map((point) => point.value != null || !!point.nm);
  const first = has.indexOf(true);
  const lastHas = has.lastIndexOf(true);
  const last = years.length ? years[years.length - 1].label : null;
  if (first < 0) return { empty: true, interior: [], stopsAt: null, last };
  const interior = years.filter((_, i) => i > first && i < lastHas && !has[i]).map((point) => point.label);
  return { empty: false, interior, stopsAt: lastHas < years.length - 1 ? years[lastHas].label : null, last };
}

export type AliasUse = { concept: string; kind: 'listed' | 'proven'; periods: number };

const LISTED_BY_TICKER = new Set(Object.values(REVENUE_FILL_BY_TICKER).flat());

/** Concepts of a row's values that are no concept of the row itself: listed fill aliases or aliases the filings prove. */
export function aliasUse(key: string, rows: ReadonlyArray<{ _periodKey: string; _concept: string }>): AliasUse[] {
  const own = new Set(CON[key] || []);
  const listed = new Set([...(FILL_CON[key] || []), ...(key === 'revenue' ? LISTED_BY_TICKER : [])]);
  const periods = new Map<string, number>();
  for (const row of rows) {
    if (row._concept.includes(' ') || own.has(row._concept)) continue;
    periods.set(row._concept, (periods.get(row._concept) || 0) + 1);
  }
  return [...periods]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([concept, count]) => ({ concept, kind: listed.has(concept) ? ('listed' as const) : ('proven' as const), periods: count }));
}

const table = (head: string[], lines: string[][]): string[] =>
  lines.length ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...lines.map((cells) => `| ${cells.join(' | ')} |`)] : ['None'];

/** docs/data-gaps.md: the whole cache in Y mode over the rows of CON, deterministic (tickers sorted, rows in CON order). */
export function gapsReport(companies: ReadonlyArray<{ ticker: string; sic?: string | number | null; facts: any }>): string {
  const keys = Object.keys(CON);
  const stat = new Map(keys.map((key) => [key, { values: 0, interior: 0, stops: 0, empty: 0 }]));
  const interior: string[][] = [];
  const stops: string[][] = [];
  const aliases: string[][] = [];
  const odd: string[][] = [];
  const noRevenue: string[] = [];
  const skipped: string[] = [];
  let counted = 0;
  for (const company of [...companies].sort((a, b) => a.ticker.localeCompare(b.ticker))) {
    const { ticker, sic, facts } = company;
    let processed;
    try {
      processed = proc(facts, 'Y', false, ticker, sic);
    } catch {
      skipped.push(ticker);
      continue;
    }
    counted += 1;
    const gaps = new Map(keys.map((key) => [key, rowGaps(processed.metricSeries[key] || [])]));
    for (const key of keys) {
      const g = gaps.get(key)!;
      const s = stat.get(key)!;
      if (g.empty) s.empty += 1;
      else s.values += 1;
      if (g.interior.length) {
        s.interior += 1;
        interior.push([ticker, key, g.interior.join(', ')]);
      }
      if (g.stopsAt) {
        s.stops += 1;
        stops.push([ticker, key, g.stopsAt, g.last || '']);
      }
    }
    if (gaps.get('revenue')!.empty && !gaps.get('netIncome')!.empty && String(sic ?? '') !== '6221') {
      noRevenue.push(`- ${ticker} (${sic ?? 'no SIC'})`);
    }
    const rows = extractRows(normalizeFacts(facts), 'Y', { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, 'Y') }, ticker);
    for (const key of keys) {
      for (const use of aliasUse(key, rows[key] || [])) aliases.push([ticker, key, use.concept, use.kind, String(use.periods)]);
    }
    const labels = new Set<string>();
    for (const key of keys) for (const point of processed.metricSeries[key] || []) if (!YEAR.test(point.label)) labels.add(point.label);
    if (labels.size) odd.push([ticker, [...labels].sort().join(', ')]);
  }
  return [
    '# Data gaps over the published cache',
    '',
    `Written by \`bun run gaps:report\` (scripts/data-gaps.ts), Y mode, ${counted} companies of data/fundamentals, the ${keys.length} rows of CON. A new gap or a newly proven alias shows here in the diff`,
    '',
    '## Summary',
    '',
    ...table(
      ['Row', 'Companies with values', 'Interior gaps', 'Stops early', 'Empty'],
      keys.map((key) => {
        const s = stat.get(key)!;
        return [key, String(s.values), String(s.interior), String(s.stops), String(s.empty)];
      }),
    ),
    '',
    '## Interior gaps',
    '',
    ...table(['Ticker', 'Row', 'Missing years'], interior),
    '',
    '## Revenue empty while net income is reported',
    '',
    ...(noRevenue.length ? noRevenue : ['None']),
    '',
    '## Rows that stop before the last year',
    '',
    ...table(['Ticker', 'Row', 'Last year with a value', 'Last year'], stops),
    '',
    '## Aliases in use',
    '',
    ...table(['Ticker', 'Row', 'Concept', 'Kind', 'Periods'], aliases),
    '',
    '## Odd columns',
    '',
    ...table(['Ticker', 'Labels that are not a year'], odd),
    '',
    ...(skipped.length ? ['## Not processed', '', ...skipped.map((ticker) => `- ${ticker}`), ''] : []),
  ].join('\n');
}
