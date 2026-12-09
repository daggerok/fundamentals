/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The inline <head> script of src/index.html must agree with shared/theme for every stored value and OS setting
// copied from accounts src/viewer/theme-inline.test.ts, patterns theme-toggle and color-palettes; the earlier sec-dash-prefs fallback is fundamentals' own
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PALETTE_KEY, THEME_KEY, isDarkTheme, readPalette, readThemeMode } from './shared/theme';

const html = readFileSync(join(__dirname, 'index.html'), 'utf8');
const code = html.match(/<script id="theme-boot">([\s\S]*?)<\/script>/)![1]!;

const run = (items: Record<string, string | null>, sys: boolean, search = '', framed = false) => {
  const classes = new Set<string>();
  const dataset: Record<string, string> = {};
  const style: Record<string, string> = {};
  const written: string[] = [];
  const store = { getItem: (k: string) => items[k] ?? null, setItem: (k: string) => written.push(k) };
  const fakeWindow: Record<string, unknown> = { matchMedia: () => ({ matches: sys }), location: { search } };
  fakeWindow.self = fakeWindow;
  fakeWindow.top = framed ? {} : fakeWindow;
  const fakeDocument = { documentElement: { classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) }, dataset, style } };
  new Function('localStorage', 'window', 'document', code)(store, fakeWindow, fakeDocument);
  return { dark: classes.has('dark'), mode: dataset.themeMode, palette: dataset.palette, embed: classes.has('embed'), framed: classes.has('embed-framed'), flat: classes.has('embed-flat'), style, written };
};
const theme = (items: Record<string, string | null>, sys: boolean) => {
  const { dark, mode } = run(items, sys);
  return { dark, mode };
};

test('inline theme boot = shared/theme', () => {
  for (const stored of [null, 'light', 'dark', 'system', 'junk']) {
    for (const sys of [false, true]) {
      const store = { getItem: (k: string) => (k === THEME_KEY ? stored : null), setItem() {} };
      const mode = readThemeMode(store);
      expect(theme({ [THEME_KEY]: stored }, sys)).toEqual({ dark: isDarkTheme(mode, sys), mode });
    }
  }
});

test('before the bundle moves it, the earlier sec-dash-prefs still picks the first paint; the new key wins', () => {
  expect(theme({ 'sec-dash-prefs': '{"dark":false}' }, true)).toEqual({ dark: false, mode: 'light' });
  expect(theme({ 'sec-dash-prefs': '{"dark":true}' }, false)).toEqual({ dark: true, mode: 'dark' });
  expect(theme({ 'sec-dash-prefs': '{broken' }, true)).toEqual({ dark: true, mode: 'system' });
  expect(theme({ 'sec-dash-prefs': '{"ticker":"AAPL"}' }, false)).toEqual({ dark: false, mode: 'system' });
  expect(theme({ [THEME_KEY]: 'light', 'sec-dash-prefs': '{"dark":true}' }, true)).toEqual({ dark: false, mode: 'light' });
});

test('inline palette boot = shared/theme', () => {
  for (const stored of [null, 'green', 'indigo', 'blue', 'junk']) {
    const store = { getItem: (k: string) => (k === PALETTE_KEY ? stored : null), setItem() {} };
    expect(run({ [PALETTE_KEY]: stored }, false).palette).toBe(readPalette(store));
  }
});

test('before the bundle moves it, the earlier Indigo Desk still picks the first paint; the new key wins', () => {
  expect(run({ 'sec-dash-prefs': '{"colorTheme":"options-desk"}' }, false).palette).toBe('indigo');
  expect(run({ 'sec-dash-prefs': '{"colorTheme":"fundamentals"}' }, false).palette).toBe('green');
  expect(run({ 'sec-dash-prefs': '{broken' }, false).palette).toBe('green');
  expect(run({ [PALETTE_KEY]: 'blue', 'sec-dash-prefs': '{"colorTheme":"options-desk"}' }, false).palette).toBe('blue');
});

test('embed mode: the theme of the address wins for this page, the saved one is neither changed nor needed', () => {
  const dark = run({ [THEME_KEY]: 'light' }, false, '?t=NFLX&embed=1&theme=dark');
  expect(dark).toMatchObject({ dark: true, embed: true, mode: 'light', written: [] });
  expect(dark.style).toEqual({ backgroundColor: '#020617', colorScheme: 'dark' });
  const light = run({ [THEME_KEY]: 'dark' }, true, '?t=NFLX&embed=1&theme=light');
  expect(light).toMatchObject({ dark: false, embed: true, mode: 'dark', written: [] });
  expect(light.style).toEqual({ backgroundColor: '#f1f5f9', colorScheme: 'light' });
  // no or a junk theme: the saved one, still with the background from the first paint
  expect(run({ [THEME_KEY]: 'dark' }, false, '?embed=1&theme=blue')).toMatchObject({ dark: true, embed: true, style: { backgroundColor: '#020617' } });
  expect(run({}, true, '?embed=1')).toMatchObject({ dark: true, embed: true });
});

test('the full page ignores a theme in the address and keeps its own background', () => {
  const page = run({ [THEME_KEY]: 'light' }, false, '?t=NFLX&theme=dark');
  expect(page).toMatchObject({ dark: false, embed: false, style: {} });
  expect(run({ [THEME_KEY]: 'light' }, false, '?t=NFLX&embed=0&theme=dark')).toMatchObject({ dark: false, embed: false });
});

test('only an embed page in a frame stops its own scrolling; opened in a tab of its own it scrolls', () => {
  expect(run({}, false, '?embed=1&t=NFLX', true).framed).toBe(true);
  expect(run({}, false, '?embed=1&t=NFLX', false).framed).toBe(false);
  expect(run({}, false, '?t=NFLX', true).framed).toBe(false);
});

test('flat embed: the card colours from the first paint, only in an embed', () => {
  expect(run({}, false, '?t=NFLX&embed=1&theme=dark&surface=flat')).toMatchObject({ flat: true, style: { backgroundColor: '#0f172a' } });
  expect(run({}, true, '?t=NFLX&embed=1&theme=light&surface=flat')).toMatchObject({ flat: true, style: { backgroundColor: '#ffffff' } });
  expect(run({}, false, '?t=NFLX&embed=1&theme=dark')).toMatchObject({ flat: false, style: { backgroundColor: '#020617' } });
  expect(run({}, true, '?surface=flat')).toMatchObject({ flat: false, embed: false, style: {} });
});
