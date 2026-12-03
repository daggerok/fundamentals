/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The chart axes drawn on happy-dom (UI review U21, U23): ticks with their unit from zero up for all-positive values,
// a zero line inside the chart when the values change sign, 11 px text, horizontal period labels that end at the newest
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
  savePrefs({ ticker, dataSource: 'cache', view: 'C', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
const chart = (title: string) => {
  const el = document.querySelector(`[data-chart="${title}"]`);
  if (!el) throw new Error(`no chart ${title}`);
  return el;
};
const ticks = (el: Element) => Array.from(el.querySelectorAll('[data-tick]')).map((t) => t.textContent ?? '');

test('AAPL revenue: ticks from 0 up in $B, no made-up negative tick, 11 px text', async () => {
  await open('AAPL');
  const revenue = chart('Revenue');
  const labels = ticks(revenue);
  expect(labels[0]).toBe('0');
  labels.slice(1).forEach((l) => expect(l).toMatch(/^\$\d+B$/));
  expect(labels.some((l) => l.startsWith('-'))).toBe(false);
  expect(revenue.querySelector('[data-zero]')!.getAttribute('data-zero')).toBe('floor');
  revenue.querySelectorAll('text').forEach((t) => expect(t.getAttribute('font-size')).toBe('11'));
  // margins in percent, EPS in dollars
  ticks(chart('Gross Margin')).slice(1).forEach((l) => expect(l).toMatch(/^\d+%$/));
  ticks(chart('EPS diluted')).slice(1).forEach((l) => expect(l).toMatch(/^\$\d+(\.\d+)?$/));
});

test('period labels are horizontal, never more than the points, and the newest is labelled', async () => {
  await open('AAPL');
  const revenue = chart('Revenue');
  const periods = Array.from(revenue.querySelectorAll('[data-period]'));
  const points = revenue.querySelectorAll('circle').length;
  expect(periods.length).toBeGreaterThan(1);
  expect(periods.length).toBeLessThan(points);
  periods.forEach((p) => expect(p.getAttribute('transform')).toBeNull());
  expect(periods[periods.length - 1]!.textContent).toBe('2026');
});

test('JPM operating cash flow changes sign: zero is a tick and a line inside the chart, losses below it', async () => {
  await open('JPM');
  const ocf = chart('Operating CF');
  const labels = ticks(ocf);
  expect(labels).toContain('0');
  expect(labels.some((l) => /^-\$\d+B$/.test(l))).toBe(true);
  expect(ocf.querySelector('[data-zero]')!.getAttribute('data-zero')).toBe('inside');
});

test('charts say their unit on the axis, so the section head names no millions', async () => {
  await open('AAPL');
  expect(document.querySelectorAll('[data-section-unit]').length).toBe(0);
});
