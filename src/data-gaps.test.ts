/// <reference types="bun" />
/// <reference types="node" />
import { expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cacheCompanies } from '../scripts/data-gaps';
import { gapsReport } from './app/gaps';

const file = fileURLToPath(new URL('../docs/data-gaps.md', import.meta.url));

test('docs/data-gaps.md is what the cache gives now', () => {
  if (!existsSync(file)) throw new Error('run bun run gaps:report and commit docs/data-gaps.md');
  const log = console.log;
  console.log = () => {};
  let text: string;
  try {
    text = gapsReport(cacheCompanies());
  } finally {
    console.log = log;
  }
  expect(text, 'run bun run gaps:report and commit docs/data-gaps.md').toBe(readFileSync(file, 'utf8'));
}, 120000);
