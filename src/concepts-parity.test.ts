import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { KEPT_CONCEPTS } from './concepts';

function blockBetween(text: string, start: string, end: string): string {
  const begin = text.indexOf(start) + start.length; // skip the marker itself
  return text.slice(begin, text.indexOf(end, begin));
}

test('fundamentals-data.py KEEP_CONCEPTS equals the CON and PART_CON lists of concepts.ts', () => {
  const py = readFileSync(new URL('../scripts/fundamentals-data.py', import.meta.url), 'utf8');
  const pyBlock = blockBetween(py, 'KEEP_CONCEPTS = frozenset("""', '""".split())');
  const fromPy = new Set(pyBlock.split(/\s+/).filter(Boolean));
  expect([...fromPy].sort()).toEqual(KEPT_CONCEPTS);
});
