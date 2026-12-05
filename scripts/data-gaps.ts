/// <reference types="bun" />
/// <reference types="node" />
// Data-quality report over the whole published cache (concept gaps plan, PR C): writes docs/data-gaps.md. Run:
// bun run gaps:report (works from any folder)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gapsReport } from '../src/app/gaps';

const root = join(__dirname, '..');
const dir = join(root, 'data', 'fundamentals');
const out = join(root, 'docs', 'data-gaps.md');

/** every company file of the cache: index.json and company_tickers.json are no companies */
export function cacheCompanies(): Array<{ ticker: string; sic: string | number | null; facts: any }> {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json' && f !== 'company_tickers.json')
    .sort()
    .map((name) => {
      const d = JSON.parse(readFileSync(join(dir, name), 'utf8'));
      return { ticker: name.replace(/\.json$/, ''), sic: d.sic ?? null, facts: d.facts };
    });
}

function main(): void {
  const log = console.log;
  console.log = () => {};
  let text: string;
  try {
    text = gapsReport(cacheCompanies());
  } finally {
    console.log = log;
  }
  writeFileSync(out, text);
  const summary = text.split('## Interior gaps')[0].split('\n').filter((line) => line.startsWith('| ') && !line.startsWith('| Row'));
  console.log(`${out}\n${summary.join('\n')}`);
}

if (require.main === module) main();
