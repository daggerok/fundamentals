/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// ⤢ in Compare mode (owner 2026-12-03: "we must have it for each individual chart but not for the card") drawn on
// happy-dom over the cached files: in Charts view the card of many charts has no ⤢ and every chart has its own, which
// opens that one chart in the full screen window with its legend, its own hover tip, and Esc gives the focus back; in
// Table view the card keeps its ⤢
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
let animate: unknown;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
  // the window appears and goes without its animation, as with reduced motion
  animate = Element.prototype.animate;
  (Element.prototype as { animate?: unknown }).animate = undefined;
});
afterAll(async () => {
  (await import('./app/cache')).setCacheBackend();
  (Element.prototype as { animate?: unknown }).animate = animate;
  console.log = log;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
beforeEach(async () => {
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  stubFetch();
  const cache = await import('./app/cache');
  cache.setCacheBackend(cache.memoryCache());
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});

const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const okCount = () => document.querySelectorAll('[data-compare-company][data-state="ok"]').length;
const dialog = () => q('[role="dialog"]');
const openCompare = async (view: 'C' | 'T') => {
  const { renderApp, savePrefs, until } = await kit();
  savePrefs({ ticker: 'AAPL', mode: 'Y', view, dataSource: 'cache' });
  unmount = (await renderApp({ url: '/?c=AAPL,MSFT' })).unmount;
  await until(() => okCount() === 2 && !!q(view === 'C' ? '[data-compare-charts] svg' : '[data-compare-tables] table'), 'AAPL and MSFT drawn');
};

test('Charts view: no ⤢ in the Compare card head, a ⤢ at the end of every chart name line', async () => {
  await openCompare('C');
  expect(q('[data-card="compare.section"] .card-head [data-expand]')).toBeNull();
  const charts = Array.from(document.querySelectorAll<HTMLElement>('[data-compare-chart]'));
  expect(charts.length).toBeGreaterThan(3);
  charts.forEach((c) => {
    const button = c.querySelector<HTMLElement>('[data-chart-expand]')!;
    expect(button.getAttribute('title')).toBe('Open big');
    expect(button.getAttribute('aria-label')).toBe(`Open ${c.getAttribute('data-compare-chart')} big`);
    // the last thing of the name's line
    expect(button.parentElement!.lastElementChild).toBe(button);
  });
});

test('a Compare chart ⤢ opens that one chart big with its legend and its own hover tip; Esc gives the focus back to its ⤢', async () => {
  const { act } = await import('react');
  const { press, key } = await kit();
  const { bigFallback } = await import('./app/chart-size');
  await openCompare('C');
  const tile = q('[data-compare-chart]')!;
  const expand = tile.querySelector<HTMLElement>('[data-chart-expand]')!;
  expand.focus();
  await press(expand);
  const win = dialog()!;
  expect(win.getAttribute('aria-label')).toBe(tile.getAttribute('data-compare-chart'));
  // one chart, in the box that takes the room under the head; with no layout here its height is the fallback from the
  // window's size (app/chart-size.ts)
  expect(win.querySelectorAll('svg[role="img"]').length).toBe(1);
  expect(win.querySelector('[data-chart-room] > [data-chart-big] svg')!.getAttribute('height')).toBe(String(bigFallback(window.innerWidth, window.innerHeight)));
  expect(win.querySelectorAll('[data-compare-line]').length).toBe(2);
  expect(Array.from(win.querySelectorAll('[data-zoom-tools] [data-legend]')).map((el) => el.getAttribute('data-legend'))).toEqual(['AAPL', 'MSFT']);
  expect(win.querySelector('[data-zoom-tools]')!.textContent).toBe(tile.querySelector('[data-compare-legend]')!.textContent);
  // the other charts stay in the card, and the window has no ⤢ of its own
  expect(win.querySelector('[data-compare-chart]')).toBeNull();
  expect(win.querySelector('[data-chart-expand]')).toBeNull();
  // the window's chart has its own crosshair: the tile under it shows none
  const svg = win.querySelector<SVGSVGElement>('[data-chart-big] svg')!;
  await act(async () => { svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 0 })); });
  const tip = win.querySelector<HTMLElement>('[data-chart-tip]')!;
  expect(tip.textContent).toContain('AAPL');
  expect(tip.textContent).toContain('MSFT');
  // inside the drawing, beside the crosshair (app/chart-size.ts tipBeside), not above it as in a tile
  expect(tip.className.split(' ')).not.toContain('bottom-full');
  expect(tip.style.top).toBe('10px');
  expect(tip.style.left).toMatch(/^\d+px$/);
  expect(tile.querySelector('[data-chart-tip]')).toBeNull();
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Close');
  await key('Escape');
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(expand);
});

test('Table view: the Compare card keeps its ⤢, which opens the tables big; no chart ⤢', async () => {
  const { press, key } = await kit();
  await openCompare('T');
  expect(document.querySelectorAll('[data-chart-expand]').length).toBe(0);
  const expand = q('[data-card="compare.section"] .card-head [data-expand]')!;
  expect(expand.getAttribute('title')).toBe('Open big');
  await press(expand);
  expect(dialog()!.querySelector('[data-compare-tables] table')).not.toBeNull();
  await key('Escape');
  expect(dialog()).toBeNull();
});
