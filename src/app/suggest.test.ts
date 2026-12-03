/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { MAX_SUGGESTIONS, findTicker, matchRank, stepIndex, suggestions, type TickerList } from './suggest';

const list: TickerList = {
  '0': { ticker: 'AAPL', title: 'Apple Inc.', cik_str: 320193 },
  '1': { ticker: 'AMD', title: 'ADVANCED MICRO DEVICES INC', cik_str: 2488 },
  '2': { ticker: 'MSFT', title: 'MICROSOFT CORP', cik_str: 789019 },
  '3': { ticker: 'PINEAPPLE', title: 'Pineapple Inc', cik_str: 1 },
};

test('suggestions: a ticker that starts with the text or a name that holds it, case ignored, prefixes before names', () => {
  expect(suggestions(list, 'a').map((c) => c.ticker)).toEqual(['AAPL', 'AMD', 'PINEAPPLE']);
  expect(suggestions(list, ' micro ').map((c) => c.ticker)).toEqual(['AMD', 'MSFT']);
  expect(suggestions(list, 'apple').map((c) => c.ticker)).toEqual(['AAPL', 'PINEAPPLE']);
  expect(suggestions(list, 'pine').map((c) => c.ticker)).toEqual(['PINEAPPLE']);
  expect(suggestions(list, '   ')).toEqual([]);
  expect(suggestions(null, 'A')).toEqual([]);
  const many: TickerList = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i), { ticker: `A${i}`, title: 'x', cik_str: i }]));
  expect(suggestions(many, 'A')).toHaveLength(MAX_SUGGESTIONS);
});

// the SEC list is ordered by size, so MSFT and names holding MS come before the ticker MS itself; XMS matches nothing
const ms: TickerList = {
  '0': { ticker: 'MSFT', title: 'MICROSOFT CORP', cik_str: 789019 },
  '1': { ticker: 'ADSK', title: 'AUTODESK, INC. (MS sales)', cik_str: 769397 },
  '2': { ticker: 'MSI', title: 'Motorola Solutions, Inc.', cik_str: 68505 },
  '3': { ticker: 'MS', title: 'MORGAN STANLEY', cik_str: 895421 },
  '4': { ticker: 'XMS', title: 'X Corp', cik_str: 2 },
};

test('suggestions: the exact ticker first, then the ticker prefixes, then the names, each kind in list order', () => {
  expect(suggestions(ms, 'MS').map((c) => c.ticker)).toEqual(['MS', 'MSFT', 'MSI', 'ADSK']);
  expect(suggestions(ms, ' ms ').map((c) => c.ticker)).toEqual(['MS', 'MSFT', 'MSI', 'ADSK']);
  expect(suggestions(ms, 'MSF').map((c) => c.ticker)).toEqual(['MSFT']);
  // the exact ticker stays in even when the prefixes alone would fill the list
  const crowd: TickerList = Object.fromEntries([
    ...Array.from({ length: 20 }, (_, i) => [String(i), { ticker: `MS${i}`, title: 'x', cik_str: i }]),
    ['99', { ticker: 'MS', title: 'MORGAN STANLEY', cik_str: 895421 }],
  ]);
  const got = suggestions(crowd, 'MS');
  expect(got).toHaveLength(MAX_SUGGESTIONS);
  expect(got[0]!.ticker).toBe('MS');
});

test('matchRank: exact 0, ticker prefix 1, name 2, none -1', () => {
  expect(matchRank(ms['3']!, 'MS')).toBe(0);
  expect(matchRank(ms['0']!, 'MS')).toBe(1);
  expect(matchRank(ms['1']!, 'MS')).toBe(2);
  expect(matchRank(ms['4']!, 'MSX')).toBe(-1);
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
