/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// A mode or a section without data says so instead of a blank page, the metrics a company does not report are named
// under their section (UI review U12), and the page language follows the language switch (U26)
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

const open = async (prefs: Record<string, unknown>) => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ dataSource: 'cache', view: 'T', ...prefs });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
/** the navbar's period segment (the first one: Settings draws the same options further down) */
const pill = (mode: string) => document.querySelector<HTMLButtonElement>(`[role="radio"][data-pill="${mode}"]`)!;
/** the navbar's charts or table switch */
const viewSwitch = () => document.querySelector<HTMLButtonElement>('[role="switch"][data-toggle]')!;
const empties = () => Array.from(document.querySelectorAll('[data-section-empty]'));

test('a saved Interim from before is Quarters now, and the choice itself stays (owner 2026-12-04)', async () => {
  await open({ ticker: 'AAPL', mode: 'I' });
  expect(empties().length).toBe(0);
  expect(document.querySelectorAll('[data-table-box]').length).toBe(4);
  expect(pill('Q').getAttribute('aria-checked')).toBe('true');
  expect(document.querySelector('[data-pill="I"]')).toBeNull();
  const { readPrefs } = await kit();
  expect(readPrefs().mode).toBe('I');
});

test('TSM: no 10-Q and its 6-K data in SEC ends 2021, so a saved Quarters draws Annual and Quarters is off with the reason', async () => {
  await open({ ticker: 'TSM', mode: 'Q', view: 'C' });
  expect(empties().length).toBe(0);
  expect(document.querySelectorAll('[data-card^="section."] [data-chart]').length).toBeGreaterThan(0);
  expect(pill('Y').getAttribute('aria-checked')).toBe('true');
  expect([pill('Q').disabled, pill('TTM').disabled]).toEqual([true, true]);
  expect(pill('Q').title).toEndWith(': No quarterly (10-Q) reports and no recent 6-K data in SEC for this company');
  // the choice stays for the next company that has it
  const { readPrefs } = await kit();
  expect(readPrefs().mode).toBe('Q');
});

test('SHEL: recent 6-K data is its Quarters; TTM is off, 6-K periods do not add up to twelve months', async () => {
  await open({ ticker: 'SHEL', mode: 'Q', view: 'C' });
  expect(pill('Q').disabled).toBe(false);
  expect(pill('Q').getAttribute('aria-checked')).toBe('true');
  expect(pill('TTM').disabled).toBe(true);
  expect(pill('TTM').title).toEndWith(': 6-K reports are half-years and other ranges: they do not add up to twelve months');
  expect(document.querySelectorAll('[data-card^="section."] [data-chart]').length).toBeGreaterThan(0);
});

test('a bank names the income metrics it does not report under the section, in tables and in charts', async () => {
  // ALLY tags no net interest income of its own (net financing revenue)
  await open({ ticker: 'ALLY', mode: 'Y' });
  const income = () => document.querySelector('[data-card="section.income"] [data-missing-metrics]')!;
  expect(income().textContent).toStartWith('No data: ');
  expect(income().textContent).toContain('Net Interest Income');
  // a named metric has no row of its own
  const rows = Array.from(document.querySelectorAll('tbody tr th')).map((th) => th.textContent ?? '');
  expect(rows.some((r) => r.startsWith('Net Interest Income'))).toBe(false);
  const { press } = await kit();
  await press(viewSwitch());
  expect(income().textContent).toContain('Net Interest Income');
});

test('the page language follows the language switch', async () => {
  await open({ ticker: 'JPM', mode: 'Y' });
  const { press } = await kit();
  expect(document.documentElement.lang).toBe('en');
  const flag = () => document.querySelector<HTMLElement>('[data-lang-button]')!;
  expect(flag().textContent).toBe('🇺🇸');
  await press(flag());
  expect(document.documentElement.lang).toBe('ru');
  // the button shows the language in use, its words and the rest of the page follow at once and the choice is kept
  expect(flag().textContent).toBe('🇷🇺');
  expect(flag().title).toBe('Язык: русский (нажми для английского)');
  expect(localStorage.getItem('fundamentals.lang')).toBe('ru');
  expect(document.querySelector('[data-missing-metrics]')!.textContent).toStartWith('Нет данных: ');
  await press(document.querySelector('[data-lang-button]'));
  expect(document.documentElement.lang).toBe('en');
});
