/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The statement tables open with the newest periods in view (UI review U15): each table box stands at its right end
// after a company loads and again after the mode changes its columns. happy-dom does no layout, so the widths of the box
// are stubbed: 100 px per period column, 1000 px visible
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
  const width = (el: HTMLElement) => (el.hasAttribute('data-table-box') ? el.querySelectorAll('thead th').length * 100 : 0);
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get() { return width(this); } });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return this.hasAttribute('data-table-box') ? 1000 : 0; } });
});
afterAll(() => {
  console.log = log;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
beforeEach(async () => {
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  stubFetch();
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});

const boxes = () => Array.from(document.querySelectorAll<HTMLElement>('[data-table-box]'));
const columns = (box: HTMLElement) => box.querySelectorAll('thead th').length;
const pill = (mode: string) => document.querySelector<HTMLButtonElement>(`[role="radio"][data-pill="${mode}"]`);

test('every table opens at its right end, with the newest period in view, and the order stays oldest first', async () => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  expect(boxes().length).toBe(4);
  for (const box of boxes()) {
    expect(columns(box)).toBeGreaterThan(10);
    expect(box.scrollLeft).toBe(columns(box) * 100 - 1000);
  }
  const heads = Array.from(boxes()[0]!.querySelectorAll('thead th')).slice(1).map((th) => th.textContent ?? '');
  expect(heads[0]! < heads[heads.length - 1]!).toBe(true);
});

test('a new mode brings its columns to the right end again; a scroll of the reader stays while the columns do', async () => {
  const { loadSaved, press, renderApp, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  const first = boxes()[0]!;
  first.scrollLeft = 0;
  // the theme changes no column: the reader's place stays
  await press(document.querySelector('[data-theme-button]'));
  expect(boxes()[0]!.scrollLeft).toBe(0);
  const annual = columns(boxes()[0]!);
  await press(pill('Q'));
  const box = boxes()[0]!;
  expect(columns(box)).toBeGreaterThan(annual);
  expect(box.scrollLeft).toBe(columns(box) * 100 - 1000);
});

test('the period row stays in view: the head sticks to the top of a box bounded by the height in view (U16); periods and names are headers, a caption names the table (U19)', async () => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  // the main part tells the tables the height in view between the navbar and the footer
  expect(document.querySelector<HTMLElement>('main')!.style.getPropertyValue('--main-h')).toMatch(/^\d+px$/);
  for (const box of boxes()) {
    expect(box.style.maxHeight).toContain('var(--main-h');
    expect(box.classList.contains('overflow-auto')).toBe(true);
    const head = box.querySelector('thead')!;
    expect(head.classList.contains('sticky')).toBe(true);
    expect(head.classList.contains('top-0')).toBe(true);
    // the corner cell stays pinned on the left too, and every head cell paints its own background over the rows
    const ths = Array.from(head.querySelectorAll('th'));
    expect(ths[0]!.classList.contains('left-0')).toBe(true);
    ths.forEach((th) => {
      expect(th.getAttribute('scope')).toBe('col');
      expect(th.className).toContain('bg-slate-50');
    });
    const rows = Array.from(box.querySelectorAll('tbody tr'));
    expect(rows.length).toBeGreaterThan(3);
    rows.forEach((tr) => {
      expect(tr.firstElementChild!.tagName).toBe('TH');
      expect(tr.firstElementChild!.getAttribute('scope')).toBe('row');
      expect(tr.querySelectorAll('td').length).toBe(ths.length - 1);
    });
  }
  const captions = boxes().map((b) => b.querySelector('caption')?.textContent);
  expect(captions[0]).toBe('📊 Income Statement, AAPL, USD, millions');
  expect(captions.every((c) => !!c && c.includes('AAPL'))).toBe(true);
});
