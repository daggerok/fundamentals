/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { DEFAULT_SCALE, PREFS_KEY, SCALE_STEPS, cleanPrefs, loadPrefs, chartPeriods, resetView, savePrefs, setChartPeriod, setPagePeriod, setTextScale, sliderToScale, snapScale, stepScale, textScale } from './prefs';

const local = { hostname: '127.0.0.1', pathname: '/' };
const pages = { hostname: 'daggerok.github.io', pathname: '/fundamentals/' };
const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

test('defaults: AAPL, annual, charts, 100% text, the data source of the host', () => {
  expect(loadPrefs(memory(), local)).toEqual({ ticker: 'AAPL', mode: 'Y', view: 'C', scale: DEFAULT_SCALE, dataSource: 'live', preferUsd: false, qLine: 'TTM', periodOverrides: {}, colourBy: 'verdict' });
  expect(loadPrefs(memory(), pages).dataSource).toBe('cache');
  expect(DEFAULT_SCALE).toBe(1);
});

test('junk is cleaned field by field, the good fields stay', () => {
  const junk = { ticker: 7, mode: 'X', view: 'chart', scale: 9, dataSource: 'ftp', preferUsd: 'yes' };
  expect(cleanPrefs(junk, local)).toEqual(cleanPrefs({}, local));
  expect(cleanPrefs({ ticker: 'JPM', mode: 'Q', view: 'T', scale: 0.9, dataSource: 'cache', preferUsd: true, qLine: 'Q', periodOverrides: { Revenues: 'Y' }, colourBy: 'section', extra: 1 }, local)).toEqual({ ticker: 'JPM', mode: 'Q', view: 'T', scale: 0.9, dataSource: 'cache', preferUsd: true, qLine: 'Q', periodOverrides: { Revenues: 'Y' }, colourBy: 'section' });
  expect(cleanPrefs({ colourBy: 'rainbow' }, local).colourBy).toBe('verdict');
  expect(cleanPrefs({ qLine: 'monthly' }, local).qLine).toBe('TTM');
  // the earlier Quarters | TTM own choices are periods too
  expect(cleanPrefs({ qLineOverrides: { Revenues: 'monthly', Assets: 'Q' } }, local).periodOverrides).toEqual({ Assets: 'Q' });
  // an Interim own choice from before Interim went under Quarters is dropped
  expect(cleanPrefs({ periodOverrides: { Revenues: 'I', Assets: 'quarterly', Cash: 'TTM' } }, local).periodOverrides).toEqual({ Cash: 'TTM' });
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

test('the text size goes in steps: a factor of the earlier slider takes the nearest step, A- and A+ stop at the ends', () => {
  expect(SCALE_STEPS).toEqual([0.8, 0.9, 1, 1.1, 1.25, 1.5]);
  // the earlier slider: 0 was 70%, 50 was 110% (its default), 100 was 150%
  expect(snapScale(sliderToScale(0))).toBe(0.8);
  expect(snapScale(sliderToScale(50))).toBe(1.1);
  expect(snapScale(sliderToScale(100))).toBe(1.5);
  expect(snapScale(1.05)).toBe(1);
  expect(snapScale(1.2)).toBe(1.25);
  expect(cleanPrefs({ scale: 1.32 }, local).scale).toBe(1.25);
  expect(stepScale(1, 1)).toBe(1.1);
  expect(stepScale(1, -1)).toBe(0.9);
  expect(stepScale(1.5, 1)).toBe(1.5);
  expect(stepScale(0.8, -1)).toBe(0.8);
  expect(stepScale(1.05, 1)).toBe(1.1);
});

test('a step of Settings sets the store and keeps the other saved choices', () => {
  const s = memory({ [PREFS_KEY]: JSON.stringify({ ticker: 'JPM', mode: 'Q', scale: 1 }) });
  const html = { setProperty: (k: string, v: string) => void s.m.set(`css ${k}`, v) };
  const real = globalThis.document;
  (globalThis as { document?: unknown }).document = { documentElement: { style: html } };
  try {
    setTextScale(1.25, s);
  } finally {
    (globalThis as { document?: unknown }).document = real;
  }
  expect(textScale.get()).toBe(1.25);
  expect(s.m.get('css --scale')).toBe('1.25');
  expect(JSON.parse(s.m.get(PREFS_KEY)!)).toEqual({ ticker: 'JPM', mode: 'Q', scale: 1.25 });
  textScale.set(DEFAULT_SCALE);
});

test('Reset view removes the choices, theme, palette and language; the proxy URLs and other apps stay', () => {
  const s = memory({ 'fundamentals.prefs': '{}', 'fundamentals-theme': 'dark', 'fundamentals-palette': 'indigo', 'fundamentals.lang': 'ru', 'fundamentals.proxy-www': 'x', 'accounts.prefs': '{}' });
  let reloaded = false;
  resetView(s, () => { reloaded = true; });
  expect(reloaded).toBe(true);
  expect([...s.m.keys()].sort()).toEqual(['accounts.prefs', 'fundamentals.proxy-www']);
});

test('the period: a chart\'s own one is saved with the page\'s line, the navbar clears it, the other choices stay', () => {
  const s = memory({ [PREFS_KEY]: JSON.stringify({ ticker: 'JPM', mode: 'Q', qLineOverrides: { Assets: 'Q' } }) });
  setPagePeriod('TTM', s);
  setChartPeriod('Revenues', 'Y', 'TTM', s);
  expect(chartPeriods.get()).toEqual({ line: 'TTM', overrides: { Revenues: 'Y' } });
  // the earlier key is gone, the new one holds the own periods
  expect(JSON.parse(s.m.get(PREFS_KEY)!)).toEqual({ ticker: 'JPM', mode: 'Q', qLine: 'TTM', periodOverrides: { Revenues: 'Y' } });
  // the page's period again is no own choice
  setChartPeriod('Revenues', 'TTM', 'TTM', s);
  expect(chartPeriods.get().overrides).toEqual({});
  setChartPeriod('Revenues', 'Q', 'TTM', s);
  // Annual and Interim keep the line of the quarterly charts, every own period cleared
  setPagePeriod('Y', s);
  expect(chartPeriods.get()).toEqual({ line: 'TTM', overrides: {} });
  setPagePeriod('Q', s);
  expect(chartPeriods.get()).toEqual({ line: 'Q', overrides: {} });
  expect(JSON.parse(s.m.get(PREFS_KEY)!)).toEqual({ ticker: 'JPM', mode: 'Q', qLine: 'Q', periodOverrides: {} });
});
