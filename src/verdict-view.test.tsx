/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The verdicts drawn on happy-dom (owner 2026-12-04): the chart line in the verdict's colour with its glyph and reason,
// the word in the big view, the glyph after a table row's name, Settings colours the charts by section instead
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

const open = async (view: 'C' | 'T', more: Record<string, unknown> = {}) => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view, mode: 'Y', ...more });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
const chart = (title: string) => document.querySelector(`[data-chart="${title}"]`)!;
const stroke = (el: Element) => (el.querySelector('polyline') as SVGElement | null)?.style.stroke;

test('a chart takes its verdict\'s colour and glyph, the reason and the basis in the tooltip; no verdict is grey without a glyph', async () => {
  await open('C');
  expect(stroke(chart('Revenue'))).toBe('var(--verdict-good)');
  const mark = chart('Revenue').querySelector<HTMLElement>('[data-verdict]')!;
  expect(mark.getAttribute('data-verdict')).toBe('good');
  expect(mark.textContent).toBe('✓Good');
  expect(mark.title).toBe('Good: +15.1% on the year, +7.7% a year over 3 years\nJudged at 2026 Q4 (the 12 months to it for flows), whatever period the chart shows');
  // a current ratio near 1 is so-so: amber line, ≈
  expect(stroke(chart('Current Ratio'))).toBe('var(--verdict-soso)');
  expect(chart('Current Ratio').querySelector('[data-verdict]')!.textContent).toStartWith('≈');
  // spending has no verdict: grey, no glyph
  expect(stroke(chart('CapEx'))).toBe('var(--verdict-none)');
  expect(chart('CapEx').querySelector('[data-verdict]')).toBeNull();
});

test('the verdict is the same in every period of the page and of a chart\'s own one', async () => {
  await open('C', { mode: 'Q', qLine: 'Q' });
  const mark = chart('Revenue').querySelector<HTMLElement>('[data-verdict]')!;
  expect(mark.getAttribute('data-verdict')).toBe('good');
  expect(mark.title).toEndWith('Judged at 2026 Q4 (the 12 months to it for flows), whatever period the chart shows');
});

test('the table puts the glyph after a row\'s name and leaves the numbers uncoloured', async () => {
  await open('T');
  const th = Array.from(document.querySelectorAll('tbody th')).find((h) => h.textContent?.startsWith('Revenue'))!;
  expect(th.querySelector('[data-verdict]')!.getAttribute('data-verdict')).toBe('good');
  expect(document.querySelector('tbody td [data-verdict]')).toBeNull();
});

test('Settings: chart colour by section puts the section colours back, the glyphs stay, the choice is saved', async () => {
  const { press, readPrefs } = await kit();
  await open('C');
  await press(document.querySelector('[aria-controls="settings-wrap"]'));
  const pills = document.querySelector('[data-colour-by]')!;
  expect(pills.getAttribute('data-colour-by')).toBe('verdict');
  await press(pills.querySelector('[data-pill="section"]'));
  expect(stroke(chart('Revenue'))).toBe('var(--chart-emerald)');
  expect(chart('Revenue').querySelector('[data-verdict]')).not.toBeNull();
  expect(readPrefs().colourBy).toBe('section');
});

test('the Overview comes first: the company verdict with its areas; the header chip names it and its problem areas', async () => {
  await open('C', { ticker: 'NEE' });
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-card]')).map((c) => c.getAttribute('data-card'));
  expect(cards[0]).toBe('overview');
  const overview = document.querySelector<HTMLElement>('[data-card="overview"]')!;
  expect(overview.querySelector('[data-overview-headline]')!.textContent).toBe('≈So-soStrong: Growth, Profitability, Cash flow. So-so: Shareholders. Weak: Balance sheet.');
  // one chip per area, its glyph and name; the tooltip lists the lead rows with their reasons
  const areas = Array.from(overview.querySelectorAll<HTMLElement>('[data-chip^="area-"]'));
  expect(areas.map((a) => a.textContent)).toEqual(['✓GoodGrowth', '✓GoodProfitability', '✓GoodCash flow', '!WeakBalance sheet', '≈So-soShareholders']);
  expect(areas[3]!.title).toStartWith('Balance sheet: Weak\n');
  // the problem lines: the weak balance sheet first, its worst row and why
  const problems = Array.from(overview.querySelectorAll<HTMLElement>('[data-overview-problems] li')).map((li) => li.textContent);
  expect(problems[0]).toStartWith('!WeakBalance sheet: ');
  expect(overview.querySelector('[data-overview-legend]')!.textContent).toContain('not investment advice');
  const chip = document.querySelector<HTMLElement>('[data-chip="verdict"]')!;
  expect(chip.textContent).toBe('≈So-soBalance sheet, Shareholders');
  expect(chip.tagName).toBe('BUTTON');
});

test('a click on a problem line rings its chart; a section head counts its weak charts', async () => {
  await open('C', { ticker: 'NEE' });
  const line = document.querySelector<HTMLButtonElement>('[data-overview-problems] button')!;
  const { act } = await import('react');
  await act(async () => line.click());
  const ringed = document.querySelector<HTMLElement>('.verdict-ring')!;
  expect(ringed.getAttribute('data-metric')).toBe('netDebtToEbitda');
  const count = document.querySelector<HTMLElement>('[data-card="section.balance"] [data-section-verdicts]');
  expect(count?.getAttribute('data-section-verdicts')).toBe('weak');
});
