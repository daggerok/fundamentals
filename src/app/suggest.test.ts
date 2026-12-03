/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { MAX_SUGGESTIONS, findTicker, stepIndex, suggestions, type TickerList } from './suggest';

const list: TickerList = {
  '0': { ticker: 'AAPL', title: 'Apple Inc.', cik_str: 320193 },
  '1': { ticker: 'AMD', title: 'ADVANCED MICRO DEVICES INC', cik_str: 2488 },
  '2': { ticker: 'MSFT', title: 'MICROSOFT CORP', cik_str: 789019 },
  '3': { ticker: 'PINEAPPLE', title: 'Pineapple Inc', cik_str: 1 },
};

test('suggestions: a ticker that starts with the text or a name that holds it, case ignored, in list order', () => {
  expect(suggestions(list, 'a').map((c) => c.ticker)).toEqual(['AAPL', 'AMD', 'PINEAPPLE']);
  expect(suggestions(list, ' micro ').map((c) => c.ticker)).toEqual(['AMD', 'MSFT']);
  expect(suggestions(list, 'apple').map((c) => c.ticker)).toEqual(['AAPL', 'PINEAPPLE']);
  expect(suggestions(list, '   ')).toEqual([]);
  expect(suggestions(null, 'A')).toEqual([]);
  const many: TickerList = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i), { ticker: `A${i}`, title: 'x', cik_str: i }]));
  expect(suggestions(many, 'A')).toHaveLength(MAX_SUGGESTIONS);
});

test('stepIndex: the arrows stop at the ends; up from none lands on the first', () => {
  expect(stepIndex(-1, 'ArrowDown', 3)).toBe(0);
  expect(stepIndex(2, 'ArrowDown', 3)).toBe(2);
  expect(stepIndex(-1, 'ArrowUp', 3)).toBe(0);
  expect(stepIndex(2, 'ArrowUp', 3)).toBe(1);
});

test('findTicker: an exact symbol only', () => {
  expect(findTicker(list, 'MSFT')?.cik_str).toBe(789019);
  expect(findTicker(list, 'MSF')).toBeUndefined();
  expect(findTicker(null, 'MSFT')).toBeUndefined();
});
