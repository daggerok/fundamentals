import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { ALIAS_BASE_CONCEPTS, KEPT_CONCEPTS } from './concepts';

function blockBetween(text: string, start: string, end: string): string {
  const begin = text.indexOf(start) + start.length; // skip the marker itself
  return text.slice(begin, text.indexOf(end, begin));
}

test('fundamentals-data.py KEEP_CONCEPTS equals every list of concepts.ts', () => {
  const py = readFileSync(new URL('../scripts/fundamentals-data.py', import.meta.url), 'utf8');
  const pyBlock = blockBetween(py, 'KEEP_CONCEPTS = frozenset("""', '""".split())');
  const fromPy = new Set(pyBlock.split(/\s+/).filter(Boolean));
  expect([...fromPy].sort()).toEqual(KEPT_CONCEPTS);
});

test('ALIAS_BASE_CONCEPTS of the fetcher equals the CON concepts', () => {
  const py = readFileSync(new URL('../scripts/fundamentals-data.py', import.meta.url), 'utf8');
  const pyBlock = blockBetween(py, 'ALIAS_BASE_CONCEPTS = frozenset("""', '""".split())');
  expect(pyBlock.split(/\s+/).filter(Boolean).sort()).toEqual(ALIAS_BASE_CONCEPTS);
});

test('ALIAS_MIN_PERIODS is the same in the fetcher and the app', () => {
  const py = readFileSync(new URL('../scripts/fundamentals-data.py', import.meta.url), 'utf8');
  expect(Number(py.match(/^ALIAS_MIN_PERIODS = (\d+)/m)?.[1])).toBe(3);
});
