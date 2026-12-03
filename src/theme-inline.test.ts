/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The inline <head> script of src/index.html must agree with shared/theme for every stored value and OS setting
// copied from accounts src/viewer/theme-inline.test.ts, pattern theme-toggle; the earlier sec-dash-prefs fallback is fundamentals' own
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { THEME_KEY, isDarkTheme, readThemeMode } from './shared/theme';

const html = readFileSync(join(__dirname, 'index.html'), 'utf8');
const code = html.match(/<script id="theme-boot">([\s\S]*?)<\/script>/)![1]!;

const run = (items: Record<string, string | null>, sys: boolean) => {
  const classes = new Set<string>();
  const dataset: Record<string, string> = {};
  const store = { getItem: (k: string) => items[k] ?? null, setItem() {} };
  const fakeWindow = { matchMedia: () => ({ matches: sys }) };
  const fakeDocument = { documentElement: { classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) }, dataset } };
  new Function('localStorage', 'window', 'document', code)(store, fakeWindow, fakeDocument);
  return { dark: classes.has('dark'), mode: dataset.themeMode };
};

test('inline theme boot = shared/theme', () => {
  for (const stored of [null, 'light', 'dark', 'system', 'junk']) {
    for (const sys of [false, true]) {
      const store = { getItem: (k: string) => (k === THEME_KEY ? stored : null), setItem() {} };
      const mode = readThemeMode(store);
      expect(run({ [THEME_KEY]: stored }, sys)).toEqual({ dark: isDarkTheme(mode, sys), mode });
    }
  }
});

test('before the bundle moves it, the earlier sec-dash-prefs still picks the first paint; the new key wins', () => {
  expect(run({ 'sec-dash-prefs': '{"dark":false}' }, true)).toEqual({ dark: false, mode: 'light' });
  expect(run({ 'sec-dash-prefs': '{"dark":true}' }, false)).toEqual({ dark: true, mode: 'dark' });
  expect(run({ 'sec-dash-prefs': '{broken' }, true)).toEqual({ dark: true, mode: 'system' });
  expect(run({ 'sec-dash-prefs': '{"ticker":"AAPL"}' }, false)).toEqual({ dark: false, mode: 'system' });
  expect(run({ [THEME_KEY]: 'light', 'sec-dash-prefs': '{"dark":true}' }, true)).toEqual({ dark: false, mode: 'light' });
});
