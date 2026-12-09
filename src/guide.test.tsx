/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The Guide (owner 2026-12-04: "similarly to Stocks or investments we must add a guide for fundamentals"; pattern
// in-app-guide): 📖 opens a modal window with "How it works" and the metric reference, one search finds in both, ✕, Esc
// and a press on the dim page close it and the focus goes back to 📖, the words follow the language
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
// the window simply appears and goes: happy-dom's animations would be cancelled after the test (ui/Zoom.tsx)
let animate: unknown;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  animate = Element.prototype.animate;
  (Element.prototype as { animate?: unknown }).animate = undefined;
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
  (Element.prototype as { animate?: unknown }).animate = animate;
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
  const { guideState } = await import('./app/guide');
  guideState.set({ open: false, query: '', target: '', jump: 0 });
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});

const open = async (view: 'C' | 'T' = 'C') => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ dataSource: 'cache', ticker: 'AAPL', mode: 'Y', view });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
const button = () => document.querySelector<HTMLButtonElement>('[data-guide-button]')!;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"][aria-label="Guide"], [role="dialog"][aria-label="Гайд"]');
const topics = () => Array.from(document.querySelectorAll('[data-guide-topic]')).map((el) => el.getAttribute('data-guide-topic'));
const metrics = () => Array.from(document.querySelectorAll('[data-guide-metric]')).map((el) => el.getAttribute('data-guide-metric'));
const search = async (text: string) => {
  const { act } = await import('react');
  const input = document.querySelector<HTMLInputElement>('[data-guide-search]')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

test('📖 opens the Guide: the topics, then every metric with its formula and how it is judged', async () => {
  await open();
  const { press } = await kit();
  expect(dialog()).toBeNull();
  expect(button().getAttribute('aria-expanded')).toBe('false');
  await press(button());
  expect(dialog()).not.toBeNull();
  expect(button().getAttribute('aria-expanded')).toBe('true');
  expect(topics()).toEqual(['start', 'period', 'view', 'colours', 'stars', 'overview', 'compare', 'industries', 'data', 'stocks', 'settings', 'advice']);
  expect(metrics().length).toBeGreaterThan(60);
  const coverage = document.querySelector('[data-guide-metric="interestCoverage"]')!;
  expect(coverage.textContent).toBe('Interest CoverageInterest coverage = operating income / interest expense: how many times the profit covers the interest on debtGood from 8.00x, weak below 3.00x; under 1.50x weak at once');
  expect(document.querySelector('[data-guide-metric="payoutFcf"]')!.textContent).toEndWith('Over the last 3 years: good up to 90.0%, weak past 120.0%');
  expect(document.querySelector('[data-guide-metric="capex"]')!.textContent).toEndWith('Spending: how much is right depends on the business');
});

test('📖 sits right before ⚙️, then the language (owner 2026-12-05, pattern in-app-guide)', async () => {
  await open();
  const nav = Array.from(document.querySelectorAll('#nav-buttons button'));
  const at = nav.indexOf(button());
  expect(at).toBeGreaterThanOrEqual(0);
  expect(nav[at + 1]!.getAttribute('aria-controls')).toBe('settings-wrap');
  expect(nav[at + 2]!.hasAttribute('data-lang-button')).toBe(true);
});

test('one search finds in the topics and the metrics; nothing found says so', async () => {
  await open();
  const { press } = await kit();
  await press(button());
  await search('ratio LOSS');
  expect(topics()).toEqual(['industries']);
  // words are found inside words: FFO's rule names a loss and its formula's "operations" holds "ratio"
  expect(metrics()).toEqual(['lossRatio', 'ffo']);
  await search('zzzz');
  expect(document.querySelector('[data-guide-empty]')!.textContent).toBe('Nothing found');
  await search('');
  expect(topics().length).toBe(12);
});

test('✕, Esc and a press on the dim page close it; the focus goes back to 📖', async () => {
  await open();
  const { press, key } = await kit();
  for (const close of ['x', 'esc', 'backdrop'] as const) {
    button().focus();
    await press(button());
    expect(dialog()).not.toBeNull();
    if (close === 'x') await press(dialog()!.querySelector('button[aria-label="Close"]'));
    else if (close === 'esc') await key('Escape', window);
    else await press(dialog()!.firstElementChild);
    const { until } = await kit();
    await until(() => dialog() === null, `closed by ${close}`);
    expect(button().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button());
  }
});

test('the Guide speaks Russian with the page', async () => {
  await open();
  const { press } = await kit();
  await press(document.querySelector('[data-lang-button]'));
  expect(button().title).toBe('Гайд и справочник метрик');
  await press(button());
  expect(dialog()!.querySelector('h3')!.textContent).toBe('Как это работает');
  expect(document.querySelector('[data-guide-topic="stars"] h4')!.textContent).toBe('Звёзды и n/all');
  await press(document.querySelector('[data-lang-button]'));
  expect(document.documentElement.lang).toBe('en');
});

test('the Guide is the full screen window of the charts; its entries flow in columns of about 26rem and are never split', async () => {
  await open();
  const { press } = await kit();
  await press(button());
  const panel = dialog()!.querySelector<HTMLElement>('.card')!;
  expect(panel.className.split(' ')).toContain('h-full');
  expect(panel.className).not.toContain('max-w-');
  expect(dialog()!.querySelector('[data-guide] [class*="columns-[26rem]"]')).not.toBeNull();
  expect(dialog()!.querySelector('[data-guide-metric]')!.className).toContain('break-inside-avoid');
  expect(dialog()!.querySelector('[data-guide-topic]')!.className).toContain('break-inside-avoid');
});

test('the search finds Russian words in the English page and English words in the Russian page, ё = е, any case', async () => {
  await open();
  const { press } = await kit();
  await press(button());
  await search('ВЫРУЧКА');
  expect(metrics()).toContain('revenue');
  await search('чистая ПРИБЫЛЬ');
  expect(metrics()).toContain('netIncome');
  await search('ёмкость');
  expect(document.querySelector('[data-guide-empty]')).not.toBeNull();
  await press(document.querySelector('[data-lang-button]'));
  await search('Free Cash Flow');
  expect(metrics()).toContain('fcf');
  await search('interest coverage');
  expect(metrics()).toEqual(['interestCoverage']);
  await press(document.querySelector('[data-lang-button]'));
});

test('the ⓘ of a row name opens the Guide with the metric searched, scrolled to and marked; the name keeps its own click', async () => {
  await open('T');
  const { press, until } = await kit();
  const th = Array.from(document.querySelectorAll('tbody th')).find((h) => h.textContent?.startsWith('Interest Coverage'))!;
  const link = th.querySelector<HTMLButtonElement>('[data-guide-link="interestCoverage"]')!;
  expect(link.getAttribute('aria-label')).toBe('Interest Coverage in the Guide');
  expect(th.hasAttribute('title')).toBe(false);
  await press(link);
  expect(dialog()).not.toBeNull();
  expect(document.querySelector<HTMLInputElement>('[data-guide-search]')!.value).toBe('Interest Coverage');
  expect(metrics()).toEqual(['interestCoverage']);
  await until(() => document.querySelector('[data-guide-metric="interestCoverage"]')!.hasAttribute('data-guide-marked'), 'marked');
});
