/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { migrateEarlierKeys, splitEarlierPrefs } from './migrate';

/** a storage in memory whose clear() throws: the move must never call it (one origin for all the owner's apps) */
const box = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => {
      throw new Error('clear() wipes every app of the origin');
    },
  };
};
const earlier = (p: Record<string, unknown>) => JSON.stringify(p);

test('the earlier record splits into the choices, the theme and the palette; the facts cache is dropped; neighbours stay', () => {
  const s = box({
    'sec-dash-prefs': earlier({ ticker: 'JPM', mode: 'Q', view: 'T', dark: false, colorTheme: 'options-desk', scaleSlider: 50, dataSource: 'cache', preferUsd: true }),
    'sec-dash-cache': '{"company":{"ticker":"JPM"},"facts":{}}',
    'sec-lang': 'ru',
    'sec-proxy-www': 'https://www.example.test/proxy',
    'sec-proxy-data': 'https://data.example.test/proxy',
    'accounts.prefs': '{"tab":"summary"}',
  });
  expect(migrateEarlierKeys(s)).toBe(6);
  expect(Object.fromEntries(s.m)).toEqual({
    'accounts.prefs': '{"tab":"summary"}',
    'fundamentals.prefs': JSON.stringify({ ticker: 'JPM', mode: 'Q', view: 'T', dataSource: 'cache', preferUsd: true, scale: 1.1 }),
    'fundamentals-theme': 'light',
    'fundamentals-palette': 'indigo',
    'fundamentals.lang': 'ru',
    'fundamentals.proxy-www': 'https://www.example.test/proxy',
    'fundamentals.proxy-data': 'https://data.example.test/proxy',
  });
  // once: nothing left to move
  expect(migrateEarlierKeys(s)).toBe(0);
});

test('dark and Emerald Ledger become dark and green; a field never stored is left to its default', () => {
  expect(splitEarlierPrefs({ dark: true, colorTheme: 'fundamentals' })).toEqual({ prefs: {}, theme: 'dark', palette: 'green' });
  expect(splitEarlierPrefs({ ticker: 'AAPL' })).toEqual({ prefs: { ticker: 'AAPL' } });
  // the slider position becomes its text size factor: 0 is 70%, 100 is 150%
  expect(splitEarlierPrefs({ scaleSlider: 0 }).prefs.scale).toBe(0.7);
  expect(splitEarlierPrefs({ scaleSlider: 100 }).prefs.scale).toBe(1.5);
});

test('a value already under the new name wins, the earlier key is removed either way', () => {
  const s = box({ 'sec-lang': 'ru', 'fundamentals.lang': 'en', 'sec-dash-prefs': earlier({ dark: true }), 'fundamentals-theme': 'light' });
  expect(migrateEarlierKeys(s)).toBe(0);
  expect(Object.fromEntries(s.m)).toEqual({ 'fundamentals.lang': 'en', 'fundamentals-theme': 'light' });
});

test('junk in the earlier record writes nothing and removes it', () => {
  for (const junk of ['{not json', '[1,2]', 'null', '"text"']) {
    const s = box({ 'sec-dash-prefs': junk });
    expect(migrateEarlierKeys(s)).toBe(0);
    expect(s.m.size).toBe(0);
  }
});

test('an empty storage stays empty', () => {
  const s = box({});
  expect(migrateEarlierKeys(s)).toBe(0);
  expect(s.m.size).toBe(0);
});
