/// <reference types="bun" />
/// <reference types="node" />
// Compares two snapshots of scripts/values-snapshot.ts. Sections: ADDED, REMOVED, CHANGED (value or nm differs), CONCEPT
// (same value, another concept), then a summary. With --fill-only a section UNEXPECTED lists what a gap-filling change
// must never do, and the exit code is 1 when it is not empty.
// Usage: bun scripts/values-diff.ts <before.tsv> <after.tsv> [--fill-only]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const WEAK_REVENUE = 'RevenueFromContractWithCustomerIncludingAssessedTax';

type Cell = { ticker: string; mode: string; kind: string; row: string; periodKey: string; value: string; nm: string; concept: string };
type Entry = { section: 'ADDED' | 'REMOVED' | 'CHANGED' | 'CONCEPT'; before?: Cell; after?: Cell; cell: Cell };
export type DiffResult = {
  sections: Record<'ADDED' | 'REMOVED' | 'CHANGED' | 'CONCEPT', string[]>;
  unexpected: string[];
  text: string;
  entries: Entry[];
};

function parse(text: string): Map<string, Cell> {
  const cells = new Map<string, Cell>();
  for (const line of text.split('\n')) {
    const [ticker, mode, kind, row, periodKey, value = '', nm = '', concept = ''] = line.split('\t');
    if (!ticker || kind === 'ERROR' || kind === undefined) continue;
    cells.set([ticker, mode, kind, row, periodKey].join('\t'), { ticker, mode, kind, row, periodKey, value, nm, concept });
  }
  return cells;
}

const shown = (cell: Cell) => (cell.value !== '' ? cell.value : cell.nm ? `nm:${cell.nm}` : '');
const tail = (cell: Cell) => ` (kind ${cell.kind})`;

function isUnexpected(entry: Entry, tickersWithValues: Set<string>): boolean {
  const { section, before, after, cell } = entry;
  if (cell.kind === 'c') return !tickersWithValues.has(cell.ticker);
  if (section === 'REMOVED') return true;
  if (section === 'ADDED') return false;
  if (before?.concept === WEAK_REVENUE) return false;
  if (cell.row === 'grossProfit' && (after?.concept || '').includes(' - ')) return false;
  if ((cell.row === 'epsDiluted' || cell.row === 'epsBasic') && (before?.concept || '').includes(' / ')) return false;
  return true;
}

export function diffValues(before: string, after: string, fillOnly: boolean): DiffResult {
  const a = parse(before);
  const b = parse(after);
  const entries: Entry[] = [];
  for (const [key, cell] of b) {
    const old = a.get(key);
    if (!old) entries.push({ section: 'ADDED', after: cell, cell });
    else if (old.value !== cell.value || old.nm !== cell.nm) entries.push({ section: 'CHANGED', before: old, after: cell, cell });
    else if (old.concept !== cell.concept) entries.push({ section: 'CONCEPT', before: old, after: cell, cell });
  }
  for (const [key, cell] of a) if (!b.has(key)) entries.push({ section: 'REMOVED', before: cell, cell });

  const lineOf = (entry: Entry) => {
    const { before: old, after: now, cell } = entry;
    const head = `${cell.ticker} ${cell.mode} ${cell.row} ${cell.periodKey}`;
    const values = `${old ? shown(old) : ''} -> ${now ? shown(now) : ''}`;
    const concepts = old?.concept !== now?.concept ? ` [${old?.concept || ''} -> ${now?.concept || ''}]` : '';
    return `${head} ${values}${concepts}${tail(cell)}`;
  };
  const names = ['ADDED', 'REMOVED', 'CHANGED', 'CONCEPT'] as const;
  const sections = { ADDED: [] as string[], REMOVED: [] as string[], CHANGED: [] as string[], CONCEPT: [] as string[] };
  for (const entry of entries) sections[entry.section].push(lineOf(entry));

  const tickersWithValues = new Set(entries.filter((e) => e.cell.kind === 'm' && e.section !== 'REMOVED').map((e) => e.cell.ticker));
  const unexpected = entries.filter((e) => isUnexpected(e, tickersWithValues)).map(lineOf);

  const out: string[] = [];
  for (const name of names) out.push(`## ${name}`, ...sections[name], '');
  if (fillOnly) out.push('## UNEXPECTED', ...unexpected, '');
  out.push('## SUMMARY');
  for (const name of names) {
    const own = entries.filter((e) => e.section === name);
    const perRow = new Map<string, number>();
    for (const e of own) perRow.set(e.cell.row, (perRow.get(e.cell.row) || 0) + 1);
    out.push(
      `${name}: ${own.length}`,
      `  per row: ${[...perRow].map(([row, n]) => `${row} ${n}`).join(', ') || '-'}`,
      `  tickers: ${[...new Set(own.map((e) => e.cell.ticker))].join(' ') || '-'}`,
    );
  }
  if (fillOnly) out.push(`UNEXPECTED: ${unexpected.length}`);
  return { sections, unexpected, text: `${out.join('\n')}\n`, entries };
}

function main(): void {
  const args = process.argv.slice(2);
  const files = args.filter((arg) => !arg.startsWith('--'));
  if (files.length !== 2) {
    console.error('usage: bun scripts/values-diff.ts <before.tsv> <after.tsv> [--fill-only]');
    process.exit(2);
  }
  const fillOnly = args.includes('--fill-only');
  const result = diffValues(readFileSync(resolve(files[0]), 'utf8'), readFileSync(resolve(files[1]), 'utf8'), fillOnly);
  process.stdout.write(result.text);
  if (fillOnly && result.unexpected.length) process.exit(1);
}

if (require.main === module) main();
