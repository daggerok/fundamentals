/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { closeGuide, fold, guideAsk, guideState, markTarget, matches, openGuide, queryWords, setGuideQuery } from './guide';

test('the Guide search: every word typed, in any order and case; an empty query shows everything', () => {
  expect(queryWords('  Net  DEBT ')).toEqual(['net', 'debt']);
  expect(queryWords('')).toEqual([]);
  const texts = ['Net Debt / EBITDA', 'Net debt over EBITDA', undefined];
  expect(matches(queryWords('ebitda net'), texts)).toBe(true);
  expect(matches(queryWords('debt margin'), texts)).toBe(false);
  expect(matches([], texts)).toBe(true);
  expect(matches(queryWords('долг'), ['Чистый долг / EBITDA'])).toBe(true);
});

test('the search folds case and ё = е, so a Russian word is found however it is typed', () => {
  expect(fold('ЁЖИК Ёлка')).toBe('ежик елка');
  expect(queryWords('Чёрный  ДОЛГ')).toEqual(['черный', 'долг']);
  expect(matches(queryWords('чёрный'), ['Черный список'])).toBe(true);
  expect(matches(queryWords('черный'), ['Чёрный список'])).toBe(true);
});

test('a jump asks for the name and the entry; the entry is marked only while the search still shows it', () => {
  expect(guideAsk('fcf', 'Free Cash Flow')).toEqual({ query: 'Free Cash Flow', target: 'fcf' });
  expect(markTarget(['revenue', 'fcf'], 'fcf')).toBe('fcf');
  expect(markTarget(['revenue'], 'fcf')).toBeNull();
  expect(markTarget(['fcf'], '')).toBeNull();
});

test('📖 opens the Guide as it was left, a jump opens it searched and counts', () => {
  guideState.set({ open: false, query: 'old', target: 'x', jump: 0 });
  openGuide();
  expect(guideState.get()).toEqual({ open: true, query: 'old', target: '', jump: 0 });
  closeGuide();
  openGuide({ query: 'ROE', target: 'roe' });
  openGuide({ query: 'ROE', target: 'roe' });
  expect(guideState.get()).toEqual({ open: true, query: 'ROE', target: 'roe', jump: 2 });
  setGuideQuery('');
  expect(guideState.get().query).toBe('');
  closeGuide();
  expect(guideState.get().open).toBe(false);
});
