/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// ⇄ Compare mode (UI review U24) drawn on happy-dom over the cached files: the company header opens it with its company,
// the Add field brings a second one, the tables have one row per company over the shared periods, Indexed starts every
// row at 100, the address keeps the list (c=AAPL,MSFT), a link opens it, Back and the navbar search leave it, and taking
// out the last company closes it
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
});
afterAll(async () => {
  (await import('./app/cache')).setCacheBackend();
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
const companies = () => Array.from(document.querySelectorAll('[data-compare-company]')).map((li) => `${li.getAttribute('data-compare-company')}:${li.getAttribute('data-state')}`);
const okCount = () => document.querySelectorAll('[data-compare-company][data-state="ok"]').length;
const rowNames = (metric: string) =>
  Array.from(document.querySelectorAll(`[data-compare-metric="${metric}"] tbody th`)).map((th) => th.textContent?.trim());
const firstCells = (metric: string) =>
  Array.from(document.querySelectorAll(`[data-compare-metric="${metric}"] tbody tr`)).map((tr) => tr.querySelector('td')?.textContent?.trim());
const param = (k: string) => new URLSearchParams(location.search).get(k);

/** types into the Add field of Compare mode and presses Add */
async function addCompany(sym: string): Promise<void> {
  const { act } = await import('react');
  const { press, byLabel } = await kit();
  const input = q<HTMLInputElement>('#compare-search')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, sym);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await press(byLabel('Add'));
}

test('the header opens Compare with its company, Add brings MSFT, the tables have a row each over the shared years', async () => {
  const { loadSaved, renderApp, savePrefs, press, until } = await kit();
  savePrefs({ ticker: 'AAPL', mode: 'Y', view: 'T', dataSource: 'cache' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  await press(q('[data-chip="compare"]'));
  await until(() => okCount() === 1, 'AAPL in Compare');
  expect(q('[data-company-header]')).toBeNull();
  expect(param('c')).toBe('AAPL');
  // the Add field offers the published cache (CACHE mode) and stays empty after a pick
  await until(() => !q<HTMLInputElement>('#compare-search')!.disabled, 'the cached list in the Add field');
  await addCompany('msft');
  await until(() => okCount() === 2, 'MSFT in Compare');
  expect(companies()).toEqual(['AAPL:ok', 'MSFT:ok']);
  expect(q<HTMLInputElement>('#compare-search')!.value).toBe('');
  expect(location.search).toBe('?t=AAPL&p=Y&v=T&c=AAPL,MSFT');
  expect(q('[role="status"]')?.textContent).toContain('Comparing AAPL, MSFT');
  // one row per company in its colour; the columns are the fiscal years both have
  expect(rowNames('revenue')).toEqual(['AAPL', 'MSFT']);
  const heads = Array.from(document.querySelectorAll('[data-compare-metric="revenue"] thead th')).map((th) => th.textContent?.trim());
  expect(heads[0]).toBe('Company');
  expect(heads.slice(1).every((h) => /^\d{4}$/.test(h ?? ''))).toBe(true);
  expect(q('[data-compare-periods]')?.textContent).toMatch(/^\d{4} to \d{4}$/);
  // Indexed: every row starts at 100
  await press(q('[data-compare-bar] [role="switch"]'));
  expect(firstCells('revenue')).toEqual(['100.0', '100.0']);
  // a fifth company is refused: the field gives way to the note at four
  await addCompany('NVDA');
  await until(() => okCount() === 3, 'NVDA');
  await addCompany('JPM');
  await until(() => okCount() === 4, 'JPM');
  expect(q('#compare-search')).toBeNull();
  expect(q('[data-compare-full]')).not.toBeNull();
  // taking out every company closes Compare and brings the dashboard back
  for (const sym of ['JPM', 'NVDA', 'MSFT', 'AAPL']) await press(q(`[data-compare-remove="${sym}"]`));
  expect(q('[data-compare]')).toBeNull();
  expect(q('[data-company-header]')).not.toBeNull();
  expect(param('c')).toBeNull();
});

test('a link opens Compare with charts and a legend; a ticker outside the cache says so on its chip', async () => {
  const { renderApp, savePrefs, until } = await kit();
  savePrefs({ ticker: 'AAPL', mode: 'Y', view: 'C', dataSource: 'cache' });
  unmount = (await renderApp({ url: '/?c=aapl,MSFT,ZZZZ' })).unmount;
  await until(() => okCount() === 2 && !!q('[data-compare-company="ZZZZ"][data-state="error"]'), 'the three companies');
  expect(q('[data-compare-error]')?.getAttribute('data-compare-error')).toBe('not-cached');
  expect(q('[data-compare-error]')?.textContent).toBe('ZZZZ is not in the published cache');
  expect(document.querySelectorAll('[data-compare-charts] svg').length).toBeGreaterThan(0);
  const legend = Array.from(document.querySelectorAll('[data-compare-charts] [data-legend]')).slice(0, 2).map((el) => el.getAttribute('data-legend'));
  expect(legend).toEqual(['AAPL', 'MSFT']);
  expect(document.title).toBe('Compare AAPL, MSFT, ZZZZ - fundamentals');
});

test('the navbar search leaves Compare for that company; Back comes into Compare again', async () => {
  const { act } = await import('react');
  const { loadSaved, renderApp, savePrefs, press, typeTicker, byLabel, until } = await kit();
  savePrefs({ ticker: 'AAPL', mode: 'Y', view: 'T', dataSource: 'cache' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  await press(q('[data-chip="compare"]'));
  await until(() => okCount() === 1, 'AAPL in Compare');
  const inCompare = `${location.pathname}${location.search}`;
  await typeTicker('JPM');
  await press(byLabel('Load company data'));
  await until(() => q('[data-company-header] h2')?.textContent === 'JPMORGAN CHASE & CO', 'JPM on the dashboard');
  expect(q('[data-compare]')).toBeNull();
  expect(param('c')).toBeNull();
  await act(async () => {
    history.replaceState(null, '', inCompare);
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
  });
  await until(() => okCount() === 1, 'Compare again after Back');
});
