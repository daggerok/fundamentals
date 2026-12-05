/// <reference types="bun" />
/// <reference types="node" />
// Every cell of every row of every company of the published cache, one tab separated line each, so two snapshots can be
// compared (scripts/values-diff.ts): a change of a rule must show exactly which values it moves.
// Usage: bun scripts/values-snapshot.ts <out.tsv>   (the argument resolves from the current folder)
// Columns: ticker, mode, kind (m metricSeries, c computedSeries), row, periodKey, value, nm, concept
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { type Point, proc } from '../src/app/process';

const dir = join(__dirname, '..', 'data', 'fundamentals');

function main(): void {
  const target = process.argv[2];
  if (!target) {
    console.error('usage: bun scripts/values-snapshot.ts <out.tsv>');
    process.exit(2);
  }
  const log = console.log;
  console.log = () => {};
  const lines: string[] = [];
  const names = readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json' && f !== 'company_tickers.json')
    .sort();
  for (const name of names) {
    const ticker = name.replace(/\.json$/, '');
    const d = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    for (const mode of ['Y', 'Q'] as const) {
      let p;
      try {
        p = proc(d.facts, mode, false, ticker, d.sic);
      } catch {
        lines.push([ticker, mode, 'ERROR'].join('\t'));
        continue;
      }
      const kinds: Array<[string, Record<string, Point[]>]> = [['m', p.metricSeries], ['c', p.computedSeries]];
      for (const [kind, series] of kinds) {
        for (const [row, points] of Object.entries(series)) {
          for (const point of points) {
            if (point.value == null && !point.nm) continue;
            lines.push(
              [ticker, mode, kind, row, point.periodKey, point.value == null ? '' : String(point.value), point.nm || '', point.src?.concept || ''].join('\t'),
            );
          }
        }
      }
    }
  }
  console.log = log;
  writeFileSync(resolve(target), `${lines.join('\n')}\n`);
  console.log(`${resolve(target)}: ${lines.length} lines, ${names.length} files`);
}

main();
