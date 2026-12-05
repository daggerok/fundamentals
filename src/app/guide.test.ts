/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { matches, queryWords } from './guide';

test('the Guide search: every word typed, in any order and case; an empty query shows everything', () => {
  expect(queryWords('  Net  DEBT ')).toEqual(['net', 'debt']);
  expect(queryWords('')).toEqual([]);
  const texts = ['Net Debt / EBITDA', 'Net debt over EBITDA', undefined];
  expect(matches(queryWords('ebitda net'), texts)).toBe(true);
  expect(matches(queryWords('debt margin'), texts)).toBe(false);
  expect(matches([], texts)).toBe(true);
  expect(matches(queryWords('долг'), ['Чистый долг / EBITDA'])).toBe(true);
});
