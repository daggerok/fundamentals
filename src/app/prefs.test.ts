/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { DEFAULT_SCALE, PREFS_KEY, cleanPrefs, loadPrefs, resetView, savePrefs, scaleToSlider, sliderToScale } from './prefs';

const local = { hostname: '127.0.0.1', pathname: '/' };
const pages = { hostname: 'daggerok.github.io', pathname: '/fundamentals/' };
const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

test('defaults: AAPL, annual, charts, 110% text, the data source of the host', () => {
  expect(loadPrefs(memory(), local)).toEqual({ ticker: 'AAPL', mode: 'Y', view: 'C', scale: DEFAULT_SCALE, dataSource: 'live', preferUsd: false });
  expect(loadPrefs(memory(), pages).dataSource).toBe('cache');
  expect(DEFAULT_SCALE).toBe(1.1);
});

test('junk is cleaned field by field, the good fields stay', () => {
  const junk = { ticker: 7, mode: 'X', view: 'chart', scale: 9, dataSource: 'ftp', preferUsd: 'yes' };
  expect(cleanPrefs(junk, local)).toEqual(cleanPrefs({}, local));
  expect(cleanPrefs({ ticker: 'JPM', mode: 'Q', view: 'T', scale: 0.7, dataSource: 'cache', preferUsd: true, extra: 1 }, local)).toEqual({ ticker: 'JPM', mode: 'Q', view: 'T', scale: 0.7, dataSource: 'cache', preferUsd: true });
  expect(loadPrefs(memory({ [PREFS_KEY]: '{broken' }), local)).toEqual(cleanPrefs({}, local));
  const boom = { getItem: () => { throw new Error('blocked'); } };
  expect(loadPrefs(boom, local).ticker).toBe('AAPL');
});

test('saved and read back; a storage that throws is safe', () => {
  const s = memory();
  const prefs = cleanPrefs({ ticker: 'TSM', preferUsd: true }, local);
  savePrefs(s, prefs);
  expect(loadPrefs(s, local)).toEqual(prefs);
  expect(() => savePrefs({ setItem: () => { throw new Error('full'); } }, prefs)).not.toThrow();
});

test('the slider position and the text size factor convert both ways', () => {
  for (let v = 0; v <= 100; v++) expect(scaleToSlider(sliderToScale(v))).toBe(v);
  expect(sliderToScale(50)).toBe(1.1);
});

test('Reset view removes the choices, theme, palette and language; the proxy URLs and other apps stay', () => {
  const s = memory({ 'fundamentals.prefs': '{}', 'fundamentals-theme': 'dark', 'fundamentals-palette': 'indigo', 'fundamentals.lang': 'ru', 'fundamentals.proxy-www': 'x', 'accounts.prefs': '{}' });
  let reloaded = false;
  resetView(s, () => { reloaded = true; });
  expect(reloaded).toBe(true);
  expect([...s.m.keys()].sort()).toEqual(['accounts.prefs', 'fundamentals.proxy-www']);
});
