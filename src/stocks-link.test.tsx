/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The Stocks link of the company header drawn on happy-dom (ui/StocksLink.tsx): its ticker page in a new tab, ⤢ opens
// the Stocks app in a window in the page's theme and language, nothing for a company Stocks does not have, the link
// while that is unknown
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
// happy-dom loads no frame pages (no network in a test) and says so on console.error for each frame drawn
const error = console.error;
// no Web Animations here, as in dashboard-cards.test.tsx: the window (ui/Zoom.tsx) opens and closes at once
let animate: unknown;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  animate = Element.prototype.animate;
  (Element.prototype as { animate?: unknown }).animate = undefined;
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
  console.error = (...a: unknown[]) => { if (!a.some((x) => String(x).includes('Iframe page loading is disabled'))) error(...a); };
});
afterAll(() => {
  (Element.prototype as { animate?: unknown }).animate = animate;
  console.log = log;
  console.error = error;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
beforeEach(async () => {
  const { removeAppKeys } = await kit();
  removeAppKeys();
  const cache = await import('./app/cache');
  cache.setCacheBackend(cache.memoryCache());
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
  document.documentElement.classList.remove('dark');
  (await import('./app/i18n')).setLang('en');
  (await kit()).removeAppKeys();
});
afterAll(async () => (await import('./app/cache')).setCacheBackend());

const chip = () => document.querySelector<HTMLAnchorElement>('[data-company-header] a[data-chip="stocks"]');
const frame = () => document.querySelector<HTMLIFrameElement>('iframe[data-stocks-frame]');

async function show(sym: string, prefs: Record<string, unknown>, meta: number | 'fails') {
  const { loadSaved, renderApp, savePrefs, stubFetch } = await kit();
  const asked: string[] = [];
  const calls = stubFetch((url) => {
    if (!url.includes('/Stocks/api/stocks/companies/')) return null;
    asked.push(url);
    if (meta === 'fails') throw new TypeError('Failed to fetch');
    return new Response(null, { status: meta });
  });
  savePrefs({ ticker: sym, dataSource: 'cache', view: 'T', mode: 'Y', ...prefs });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  const { settle } = await kit();
  await settle();
  return { asked, calls };
}

test('the company header links its Stocks ticker page, and its window button opens the Stocks app in a window in the dark theme and Russian', async () => {
  const { asked } = await show('JPM', {}, 200);
  // Russian after the load (loadSaved presses the English load button); the header follows the language at once
  const { act } = await import('react');
  const { setLang } = await import('./app/i18n');
  await act(async () => setLang('ru'));
  expect(asked).toEqual(['https://daggerok.github.io/Stocks/api/stocks/companies/JPM/meta.json']);
  expect(chip()!.href).toBe('https://daggerok.github.io/investments/#stocks/ticker=JPM');
  expect(chip()!.target).toBe('_blank');
  expect(document.querySelector('[data-stocks]')!.getAttribute('data-stocks')).toBe('covered');
  expect(frame()).toBeNull();
  const { press } = await kit();
  document.documentElement.classList.add('dark');
  await press(document.querySelector('[data-stocks-window]'));
  expect(frame()!.getAttribute('src')).toBe('https://daggerok.github.io/Stocks/?embed=1&theme=dark&lang=ru#ticker=JPM');
  // the frame takes the room of the full screen window, not a share of the screen height (owner 2026-12-05)
  expect(frame()!.className.split(' ')).toContain('flex-1');
  expect(frame()!.className).not.toContain('vh]');
  expect(chip()!.textContent).toContain('рейтинги, оценка');
  expect(document.querySelector('[data-stocks-window]')!.getAttribute('aria-label')).toBe('Открыть Stocks в окне поверх страницы');
  // one split chip: the link and the window button in one box, the button draws a window (a rect), not ⤢
  const box = document.querySelector('[data-stocks]')!;
  expect(box.contains(chip())).toBe(true);
  expect(box.contains(document.querySelector('[data-stocks-window]'))).toBe(true);
  expect(document.querySelector('[data-stocks-window] svg rect')).not.toBeNull();
  expect(document.querySelector<HTMLAnchorElement>('[data-stocks-tab]')!.href).toBe('https://daggerok.github.io/investments/#stocks/ticker=JPM');
});

test('a company Stocks does not have gets no link; a failed check keeps it', async () => {
  await show('AAPL', {}, 404);
  expect(chip()).toBeNull();
  expect(document.querySelector('[data-stocks-window]')).toBeNull();
  await unmount?.();
  unmount = null;
  await show('AAPL', {}, 'fails');
  expect(chip()!.href).toBe('https://daggerok.github.io/investments/#stocks/ticker=AAPL');
  expect(document.querySelector('[data-stocks]')!.getAttribute('data-stocks')).toBe('unknown');
  // a light page opens the window light
  const { press } = await kit();
  await press(document.querySelector('[data-stocks-window]'));
  expect(frame()!.getAttribute('src')).toBe('https://daggerok.github.io/Stocks/?embed=1&theme=light&lang=en#ticker=AAPL');
});
