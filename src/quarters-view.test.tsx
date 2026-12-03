/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Q mode drawn on happy-dom (financial review F6, F10, UI review U20): a TTM column at the newest end, a mark on the
// derived Q4 cells, return ratios on the trailing twelve months named so, charts with quarters only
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
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  stubFetch();
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});

const open = async (ticker: string, view: 'T' | 'C', mode: 'Y' | 'Q' = 'Q') => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ ticker, dataSource: 'cache', view, mode });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
/** the column headers of the first table */
const headers = (): HTMLElement[] => Array.from(document.querySelector('thead')!.querySelectorAll<HTMLElement>('th')).slice(1);
/** the cells of the row whose name starts with this text, by column header */
const row = (name: string): Map<string, HTMLElement> => {
  const tr = Array.from(document.querySelectorAll('tbody tr')).find((r) => r.querySelector('td')?.textContent?.startsWith(name));
  if (!tr) throw new Error(`no row ${name}`);
  const heads = Array.from(tr.closest('table')!.querySelectorAll('thead th')).slice(1).map((th) => th.textContent ?? '');
  const cells = Array.from(tr.querySelectorAll<HTMLElement>('td')).slice(1);
  return new Map(heads.map((head, i) => [head, cells[i]!]));
};
const number = (cell: HTMLElement | undefined) => cell?.textContent?.replace(/[^\d.,-]/g, '');

test('AAPL Q table: Q4 and FY columns, then TTM at the newest end with its tooltip', async () => {
  await open('AAPL', 'T');
  const labels = headers().map((th) => th.textContent);
  expect(labels.slice(-6)).toEqual(['2026 Q1', '2026 Q2', '2026 Q3', '2026 Q4', '2026 FY', 'TTM']);
  const ttm = headers().at(-1)!;
  expect(ttm.hasAttribute('data-ttm')).toBe(true);
  expect(ttm.getAttribute('title')).toBe('Trailing twelve months: the sum of the last 4 quarters');
  const revenue = row('Revenue');
  expect(number(revenue.get('2026 Q4'))).toBe('114,477');
  // the newest quarter is a Q4, so the TTM is the four quarters of fiscal 2026 = the year
  expect(number(revenue.get('TTM'))).toBe('478,834');
  // balances have no TTM
  expect(row('Total Assets').get('TTM')!.textContent).toBe('--');
});

test('a derived Q4 cell carries a mark that says how it was derived; reported cells carry none', async () => {
  await open('AAPL', 'T');
  const mark = row('Revenue').get('2026 Q4')!.querySelector('[data-derived]')!;
  expect(mark.getAttribute('data-derived')).toBe('fyMinus9m');
  expect(mark.getAttribute('title')).toBe('derived: FY minus 9 months');
  expect(row('Revenue').get('2026 Q3')!.querySelector('[data-derived]')).toBeNull();
  expect(row('Revenue').get('2026 FY')!.querySelector('[data-derived]')).toBeNull();
});

test('ROE and ROA are named TTM in Q mode and use the trailing net income over the average equity', async () => {
  await open('AAPL', 'T');
  const roe = row('ROE (TTM)');
  // 2026 Q3: (27,466 + 42,097 + 29,578 + 29,789) / ((65,830 + 107,520) / 2) = 148.75%, not 29,789 / 107,520 = 27.7%
  expect(number(roe.get('2026 Q3'))).toMatch(/^148\.[78]$/);
  expect(row('ROA (TTM)').get('2026 Q3')!.textContent).not.toBe('--');
  // margins stay per quarter: 29,789 / 109,417
  expect(number(row('Net Margin').get('2026 Q3'))).toBe('27.2');
});

test('Y mode keeps its names and columns: no TTM, no Q4', async () => {
  await open('AAPL', 'T', 'Y');
  expect(headers().some((th) => th.textContent === 'TTM')).toBe(false);
  expect(() => row('ROE (TTM)')).toThrow();
  expect(row('ROE').get('2026')!.textContent).not.toBe('--');
  expect(document.querySelector('[data-derived]')).toBeNull();
});

test('Q charts draw quarters only (no FY point) and the derived Q4 points hollow with a title', async () => {
  await open('AAPL', 'C');
  const revenue = document.querySelector('[data-chart="Revenue"]')!;
  const periods = Array.from(revenue.querySelectorAll('[data-period]')).map((p) => p.textContent ?? '');
  expect(periods.length).toBeGreaterThan(1);
  periods.forEach((label) => expect(label).toMatch(/^\d{4} Q[1-4]$|^\d{4}-\d{2}-\d{2}$/));
  // the newest point is the 2026 Q4, not the 2026 FY that sorts after it
  expect(periods.at(-1)).toBe('2026 Q4');
  const derived = Array.from(revenue.querySelectorAll('circle[data-derived]'));
  expect(derived.length).toBeGreaterThan(5);
  expect(derived.at(-1)!.getAttribute('fill')).toBe('none');
  expect(derived.at(-1)!.querySelector('title')!.textContent).toBe('2026 Q4: derived: FY minus 9 months');
  expect(document.querySelector('[data-chart="ROE (TTM)"]')).not.toBeNull();
});
