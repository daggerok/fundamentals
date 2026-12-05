/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Keyboard and screen reader behaviour of the page drawn on happy-dom (UI review U25, U13): the ticker search is an ARIA
// combobox, the page has its landmarks and headings, a status line says what loads and what came on screen, a failure
// is an alert
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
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
});
afterAll(async () => (await import('./app/cache')).setCacheBackend());

const field = () => document.querySelector<HTMLInputElement>('input[role="combobox"]')!;
const list = () => document.getElementById(field().getAttribute('aria-controls')!)!;
const options = () => Array.from(list().querySelectorAll<HTMLElement>('[role="option"]'));
const active = () => field().getAttribute('aria-activedescendant');
const status = () => document.querySelector('[role="status"]')!;
// the start gives the focus to the load button 50 ms after the first draw (ui/TickerSearch.tsx): that timer is let run
// out first, so it does not take the focus from the field in the middle of a test (a slow CI run did; the button may
// already hold the focus earlier, given when the ticker list arrived)
const startFocus = async () => {
  const { byLabel, until } = await kit();
  const { act } = await import('react');
  await act(async () => {
    await new Promise((r) => setTimeout(r, 120));
  });
  await until(() => document.activeElement === byLabel('Load company data'), 'the focus on the load button after the start');
};
const sectionTitles = () => Array.from(document.querySelectorAll('[data-card^="section."] h2')).map((h) => h.textContent);

test('the ticker field is a combobox: Down and Up move the active option, Enter loads it, Escape closes the list', async () => {
  const { key, renderApp, savePrefs, stubFetch, typeTicker, until } = await kit();
  stubFetch();
  // the published cache, as on the Pages site (no proxy runs in a test)
  savePrefs({ dataSource: 'cache' });
  unmount = (await renderApp()).unmount;
  await startFocus();
  expect(field().getAttribute('aria-expanded')).toBe('false');
  expect(field().getAttribute('aria-autocomplete')).toBe('list');
  expect(list().getAttribute('role')).toBe('listbox');
  expect(list().hidden).toBe(true);

  field().focus();
  await typeTicker('JP');
  expect(field().getAttribute('aria-expanded')).toBe('true');
  expect(list().hidden).toBe(false);
  expect(options().length).toBeGreaterThan(1);
  expect(active()).toBeNull();
  // Escape closes the list and stops there: nothing else hears it
  let heard = 0;
  const count = (e: KeyboardEvent) => { if (e.key === 'Escape') heard += 1; };
  document.addEventListener('keydown', count);
  await key('Escape', field());
  document.removeEventListener('keydown', count);
  expect(heard).toBe(0);
  expect(field().getAttribute('aria-expanded')).toBe('false');
  // Down opens it again on the first option, Down and Up step along, the active one is aria-selected
  await key('ArrowDown', field());
  expect(field().getAttribute('aria-expanded')).toBe('true');
  expect(active()).toBe(options()[0]!.id);
  await key('ArrowDown', field());
  await key('ArrowDown', field());
  await key('ArrowUp', field());
  expect(active()).toBe(options()[1]!.id);
  expect(options()[1]!.getAttribute('aria-selected')).toBe('true');
  expect(options()[0]!.getAttribute('aria-selected')).toBe('false');
  // Up stops at the first option (JPM, the one the cache has)
  await key('ArrowUp', field());
  await key('ArrowUp', field());
  expect(active()).toBe(options()[0]!.id);
  expect(options()[0]!.querySelector('span')!.textContent).toBe('JPM');
  // Enter loads the active option
  await key('Enter', field());
  await until(() => sectionTitles().length === 4 && document.querySelector('[data-company-header] h2')!.textContent!.toUpperCase().includes('JPMORGAN'), 'the company of the option');
  expect(field().value).toBe('JPM');
  expect(field().getAttribute('aria-expanded')).toBe('false');
  expect(active()).toBeNull();
}, 20000);

test('a press on an option loads it; the list closes when the focus leaves the field', async () => {
  const { press, renderApp, savePrefs, stubFetch, typeTicker, until } = await kit();
  stubFetch();
  savePrefs({ dataSource: 'cache' });
  unmount = (await renderApp()).unmount;
  await startFocus();
  field().focus();
  await typeTicker('AAP');
  const { act } = await import('react');
  await act(async () => { field().blur(); });
  expect(field().getAttribute('aria-expanded')).toBe('false');
  field().focus();
  await typeTicker('AAPL');
  const aapl = options().find((o) => o.querySelector('span')!.textContent === 'AAPL')!;
  await press(aapl);
  await until(() => sectionTitles().length === 4, 'AAPL');
  expect(document.querySelector('[data-company-header] h2')!.textContent!.toUpperCase()).toContain('APPLE');
}, 20000);

test('landmarks and headings: header, main, footer, the app name as h1, a section title as h2', async () => {
  const { loadSaved, renderApp, savePrefs, stubFetch } = await kit();
  stubFetch();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  expect(document.querySelectorAll('header').length).toBe(1);
  expect(document.querySelectorAll('main').length).toBe(1);
  expect(document.querySelectorAll('footer').length).toBe(1);
  expect(document.querySelector('header h1')!.textContent).toBe('Fundamentals');
  expect(document.querySelectorAll('h1').length).toBe(1);
  // the company and every section have an h2 inside main
  expect(document.querySelector('main [data-company-header] h2')).not.toBeNull();
  expect(sectionTitles().length).toBe(4);
  expect(document.querySelector('main [role="status"]')).not.toBeNull();
}, 20000);

test('the status line says the company loads, then which one is on screen; a failure is an alert and the line goes quiet', async () => {
  const { byLabel, press, renderApp, savePrefs, stubFetch, typeTicker, until } = await kit();
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => (release = r));
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const jpm = readFileSync(join(__dirname, '..', 'data', 'fundamentals', 'JPM.json'), 'utf8');
  // JPM's file waits until the test lets it through, so the loading line can be read
  stubFetch((url) => (url.endsWith('/JPM.json') ? (gate.then(() => new Response(jpm, { status: 200 })) as unknown as Response) : null));
  savePrefs({ ticker: 'JPM', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  expect(status().textContent).toBe('');
  await press(byLabel('Load company data'));
  expect(status().getAttribute('data-status')).toBe('company');
  expect(status().textContent).toBe('Loading JPM…');
  // let it through inside act, so the updates of the rest of the load are drawn: released outside act, the full bun test
  // run (not this file alone) never drew them
  const { act } = await import('react');
  await act(async () => {
    release();
    await new Promise((r) => setTimeout(r, 0));
  });
  await until(() => status().getAttribute('data-status') === 'done', 'JPM on screen');
  expect(status().textContent).toBe('JPM on screen: JPMORGAN CHASE & CO');
  // GM has no cached file: the Banner is the alert, the status line says nothing
  await typeTicker('GM');
  await press(byLabel('Load company data'));
  await until(() => !!document.querySelector('[role="alert"]'), 'the error banner');
  expect(status().textContent).toBe('');
}, 20000);
