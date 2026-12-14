/// <reference types="bun" />
/// <reference types="node" />
// The verdicts of every row over the whole published cache (plan reports/2026-12-04-fundamentals-verdicts-plan.md): how
// many companies get good, so-so, weak and no verdict per row, printed to stdout so a change of a
// threshold can be compared. Run: bun run verdicts:report (works from any folder)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasQuarterlyReports } from '../src/app/period';
import { proc } from '../src/app/process';
import { sectionsFor } from '../src/app/statements';
import { verdictOf, type Verdict } from '../src/app/verdict';

const root = join(__dirname, '..');
const dir = join(root, 'data', 'fundamentals');

function main(): void {
  const log = console.log;
  console.log = () => {};
  const counts = new Map<string, Record<Verdict, number>>();
  let companies = 0;
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const ticker = name.replace(/\.json$/, '');
    const d = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    let annual;
    try {
      annual = proc(d.facts, 'Y', false, ticker, d.sic);
    } catch {
      continue;
    }
    const quarterly = hasQuarterlyReports(annual.reporting.availableForms) ? proc(d.facts, 'Q', false, ticker, d.sic) : null;
    companies += 1;
    for (const section of sectionsFor(annual.industry.kind)) {
      for (const m of [...section.metrics, ...(section.computed || [])]) {
        // a row the company does not report is not drawn, so it is not counted
        if (!(annual.metricSeries[m.key] ?? annual.computedSeries[m.key])?.some((p) => p.value != null || p.nm)) continue;
        const c = counts.get(m.key) ?? { good: 0, soso: 0, weak: 0, none: 0 };
        c[verdictOf(m.key, { annual, quarterly }).verdict] += 1;
        counts.set(m.key, c);
      }
    }
  }
  console.log = log;
  const lines = [
    '# Verdicts over the published cache',
    '',
    `Written by \`bun run verdicts:report\` (scripts/verdict-distribution.ts) over ${companies} companies of data/fundamentals: per row, how many companies that report it get each verdict (src/app/verdict.ts, src/app/verdict-rules.ts).`,
    '',
    '| Row | Good | So-so | Weak | No verdict |',
    '|---|---:|---:|---:|---:|',
    ...Array.from(counts).map(([key, c]) => `| ${key} | ${c.good} | ${c.soso} | ${c.weak} | ${c.none} |`),
    '',
  ];
  console.log(lines.join('\n'));
}

main();
