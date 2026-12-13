/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The numbers of the tables drawn one way (UI review U17, ui/format.ts): a row keeps one decimal rule, unknown is "--",
// a negative has an ASCII minus, the cells have tabular figures and the unit is said once in the section head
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

const open = async (ticker: string) => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ ticker, dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
/** the cells of the row whose name starts with this text */
const row = (name: string): string[] => {
  const tr = Array.from(document.querySelectorAll('tbody tr')).find((r) => r.querySelector('th')?.textContent?.startsWith(name));
  if (!tr) throw new Error(`no row ${name}`);
  return Array.from(tr.querySelectorAll('td')).map((td) => td.textContent ?? '');
};
const known = (cells: string[]) => cells.filter((c) => c !== '--');

test('a TSM row of millions has no decimals at all (2,894,308, not 2,894,307.7 under 1,587,415)', async () => {
  await open('TSM');
  const revenue = known(row('Revenue'));
  expect(revenue.length).toBeGreaterThan(5);
  revenue.forEach((c) => expect(c).toMatch(/^\d{1,3}(,\d{3})+$/));
  expect(revenue).toContain('2,894,308');
  known(row('EPS diluted')).forEach((c) => expect(c).toMatch(/^\d+\.\d{2}$/));
  known(row('Gross Margin')).forEach((c) => expect(c).toMatch(/^\d+\.\d%$/));
  known(row('Current Ratio')).forEach((c) => expect(c).toMatch(/^\d+\.\d{2}x$/));
  // shares in millions always with one decimal
  known(row('Shares Outstanding')).forEach((c) => expect(c).toMatch(/^\d{1,3}(,\d{3})*\.\d$/));
  // unknown periods say "--", never an em dash
  expect(row('Total Assets')[0]).toBe('--');
  expect(document.querySelector('tbody')!.textContent).not.toContain('—');
});

test('negatives have an ASCII minus; the money unit is in the head and only per share rows name their currency', async () => {
  await open('JPM');
  const ocf = known(row('Operating CF'));
  const negative = ocf.filter((c) => c.startsWith('-'));
  expect(negative.length).toBeGreaterThan(0);
  negative.forEach((c) => expect(c).toMatch(/^-\d{1,3}(,\d{3})*$/));
  expect(Array.from(document.querySelectorAll('[data-section-unit]')).map((u) => u.textContent)).toEqual(['USD, millions', 'USD, millions', 'USD, millions', 'USD, millions']);
  // the names without the verdict glyph after them (ui/VerdictMark.tsx)
  const names = Array.from(document.querySelectorAll('tbody tr th')).map((th) => (th.textContent ?? '').replace(th.querySelector('[data-verdict]')?.textContent ?? '\u0000', ''));
  expect(names).toContain('Revenue');
  expect(names).toContain('EPS diluted (USD)');
  expect(names).toContain('Net Margin');
  expect(names).toContain('Shares Outstanding (M)');
  expect(names.some((n) => n.includes('$'))).toBe(false);
  // every value cell draws with tabular figures
  const cells = Array.from(document.querySelectorAll('tbody td'));
  expect(cells.length).toBeGreaterThan(50);
  cells.forEach((td) => expect(td.classList.contains('num')).toBe(true));
});
