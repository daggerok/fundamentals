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
  // the tooltip is the mark's own anchor: its name says the reason, the basis and the rule; a key focus draws it
  const anchor = mark.closest<HTMLElement>('[data-verdict-mark]')!;
  expect(anchor.getAttribute('aria-label')).toBe('✓ Good: +15.1% on the year, +7.7% a year over 3 years\nJudged on the last 12 months to 2026 Q4 (balances at that quarter), whatever period the chart shows\nRule: Good is +5% or more on the year with no fall over 3 years; weak is -5% or worse on the year, or a fall on the year and over 3 years; else so-so');
  const { act } = await import('react');
  document.documentElement.setAttribute('data-keys', '');
  await act(async () => anchor.focus());
  const tip = document.querySelector('[data-verdict-tip]')!;
  expect(tip.getAttribute('role')).toBe('tooltip');
  expect(tip.querySelector('[data-verdict-explain="head"]')!.textContent).toBe('✓ Good: +15.1% on the year, +7.7% a year over 3 years');
  expect(anchor.getAttribute('aria-describedby')).toBe(tip.id);
  await act(async () => anchor.blur());
  expect(document.querySelector('[data-verdict-tip]')).toBeNull();
  document.documentElement.removeAttribute('data-keys');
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
  const anchor = mark.closest<HTMLElement>('[data-verdict-mark]')!;
  expect(anchor.getAttribute('aria-label')).toContain('Judged on the last 12 months to 2026 Q4 (balances at that quarter), whatever period the chart shows');
  // quarters drawn, the verdict judged on the TTM: the basis stands next to the glyph
  expect(anchor.querySelector('[data-verdict-basis]')!.textContent).toBe('TTM 2026 Q4');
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

test('the header chip opens the verdict panel: the verdict on the title line, five areas, the problem area chosen first with its lead charts', async () => {
  await open('C', { ticker: 'NEE' });
  const { act } = await import('react');
  // no Overview card on the page any more
  expect(document.querySelector('[data-card="overview"]')).toBeNull();
  const chip = document.querySelector<HTMLButtonElement>('[data-chip="verdict"]')!;
  expect(chip.textContent).toBe('≈So-soBalance sheet, Shareholders');
  expect(chip.getAttribute('aria-expanded')).toBe('false');
  // a closed panel draws no charts
  expect(document.querySelector('[data-verdict-panel]')).toBeNull();
  await act(async () => chip.click());
  expect(chip.getAttribute('aria-expanded')).toBe('true');
  const panel = document.getElementById('verdict-wrap')!;
  expect(panel.hasAttribute('inert')).toBe(false);
  expect(panel.querySelector('[data-verdict-head]')!.textContent).toBe('≈So-so★★★★20.5/28(73%)Strong: Growth, Profitability, Cash flow. So-so: Shareholders. Weak: Balance sheet.');
  // The company total deduplicates repeated metric rows across sections; each section's local denominator still includes its context charts.
  const company = document.querySelector<HTMLElement>('[data-company-header] [data-stars="company"]')!;
  expect(company.textContent).toBe('★★★★20.5/28(73%)');
  expect(company.getAttribute('aria-label')).toEndWith(': 4 of 5 stars, 20.5 of 28 points (73%): 16 strong, 9 so-so, 3 weak; a so-so chart counts half');
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-card^="section."] [data-stars="section"]'));
  const sum = sections.reduce((all, s) => all + Number(s.querySelector('.num')!.textContent!.split('/')[1]), 0);
  expect(sum).toBe(33);
  expect(Number(company.textContent!.match(/\/(\d+)/)?.[1])).toBeLessThan(sum);
  const tabs = Array.from(panel.querySelectorAll<HTMLElement>('[role="tab"]'));
  expect(tabs.map((tab) => tab.getAttribute('data-area'))).toEqual(['growth', 'profitability', 'cash', 'balance', 'shareholders']);
  // it opens on the first problem area: the balance sheet, its lead charts together with their reasons
  expect(tabs[3]!.getAttribute('aria-selected')).toBe('true');
  const detail = panel.querySelector<HTMLElement>('[data-area-detail]')!;
  expect(detail.getAttribute('data-area-detail')).toBe('balance');
  // the area's own stars over its lead rows
  expect(detail.querySelector('[data-stars="area"]')!.textContent).toBe('★0/1(0%)');
  expect(Array.from(detail.querySelectorAll('[data-area-chart]')).map((c) => c.getAttribute('data-area-chart'))).toEqual(['netDebtToEbitda']);
  // a lead row with no data keeps a tile that says why, so no row of the area goes missing
  expect(detail.querySelector('[data-area-empty="interestCoverage"]')!.textContent).toContain('Interest Coverage');
  expect(detail.querySelector('[data-area-reason="netDebtToEbitda"]')!.textContent).toBe('!Weak6.70x: good from 4.50x, weak past 6.00x (TTM 2026 Q1)Show on the page');
  // the panel's copies carry no anchor, so a jump finds the chart of the page
  expect(detail.querySelector('[data-metric]')).toBeNull();
  // another area: its charts in place of the others
  await act(async () => tabs[2]!.click());
  expect(panel.querySelector('[data-area-detail]')!.getAttribute('data-area-detail')).toBe('cash');
  expect(panel.querySelector('[data-verdict-legend]')!.textContent).toContain('not investment advice');
});

test('Show on the page closes the panel and rings the chart of the page; the navbar button opens the panel at any scroll', async () => {
  await open('C', { ticker: 'NEE' });
  const { act } = await import('react');
  const nav = document.querySelector<HTMLButtonElement>('[data-verdict-button]')!;
  expect(nav.getAttribute('data-verdict-button')).toBe('soso');
  await act(async () => nav.click());
  const go = document.querySelector<HTMLButtonElement>('#verdict-wrap [data-go="netDebtToEbitda"]')!;
  await act(async () => go.click());
  await act(async () => new Promise((r) => requestAnimationFrame(() => r(null))));
  expect(document.getElementById('verdict-wrap')!.hasAttribute('inert')).toBe(true);
  const ringed = document.querySelector<HTMLElement>('.verdict-ring')!;
  expect(ringed.getAttribute('data-metric')).toBe('netDebtToEbitda');
  expect(ringed.closest('#verdict-wrap')).toBeNull();
  const stars = document.querySelector<HTMLElement>('[data-card="section.balance"] [data-stars="section"]');
  expect(stars?.getAttribute('aria-label')).toBe('🏦 Balance Sheet: 3 of 5 stars, 2.5 of 6 points (42%): 2 strong, 1 so-so, 3 weak; a so-so chart counts half');
});
