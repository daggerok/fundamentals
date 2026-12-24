/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The chart axes drawn on happy-dom (UI review U21, U23): ticks with their unit from zero up for all-positive values,
// a zero line inside the chart when the values change sign, 11 px text, horizontal period labels that end at the newest;
// the points by period, the latest value and its change, the name for a screen reader and the hover tip (U22)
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
  // a tick next to a marked value gives way to it, the floor's 0 included (ui/ValueMarks.tsx)
  labels.forEach((l) => expect(l).toMatch(/^(0|\$\d+B)$/));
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

const cxs = (el: Element) => Array.from(el.querySelectorAll('svg > circle')).map((c) => Number(c.getAttribute('cx')));

test('JPM share buybacks: the points sit by year, so the four years without a number stay a gap', async () => {
  await open('JPM');
  const x = cxs(chart('Share Buybacks'));
  // 2007 to 2010, then 2015 to 2025: one year is one step, 2010 to 2015 five
  const year = x[1]! - x[0]!;
  expect(year).toBeGreaterThan(0);
  expect((x[4]! - x[3]!) / year).toBeCloseTo(5, 1);
  expect((x[5]! - x[4]!) / year).toBeCloseTo(1, 1);
});

test('a chart names itself, shows its latest value and the change against a year before', async () => {
  await open('AAPL');
  const revenue = chart('Revenue');
  const svg = revenue.querySelector('svg[role="img"]')!;
  expect(svg.getAttribute('role')).toBe('img');
  // the verdict and its reason end the name (app/verdict.ts, ui/verdict-words.ts)
  expect(svg.getAttribute('aria-label')).toMatch(/^Revenue, \d{4} to 2026, latest \$\d+(\.\d+)?B, verdict: good, \+\d+\.\d% on the year, \+\d+\.\d% a year over 3 years$/);
  expect(revenue.querySelector('[data-chart-latest] .num')!.textContent).toMatch(/^\$\d+(\.\d+)?B$/);
  expect(revenue.querySelector('[data-chart-change]')!.textContent).toMatch(/^[+-]\d+\.\d%$/);
  expect(revenue.querySelector('[data-chart-change]')!.getAttribute('title')).toBe('Against 2025');
  // a percent metric changes by points
  expect(chart('Gross Margin').querySelector('[data-chart-change]')!.textContent).toMatch(/^[+-]\d+\.\d pp$/);
});

test('a pointer over a chart shows the crosshair and a tip with the period and the value; leaving hides them', async () => {
  const { act } = await import('react');
  await open('AAPL');
  const revenue = chart('Revenue');
  const svg = revenue.querySelector('svg[role="img"]')!;
  // happy-dom lays nothing out: the svg starts at 0, so a pointer far right is over the newest point
  await act(async () => {
    svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 9999, clientY: 50 }));
  });
  const tip = revenue.querySelector('[data-chart-tip]')!;
  expect(tip.textContent).toMatch(/^\$\d+(\.\d+)?B 2026$/);
  expect(revenue.querySelector('[data-crosshair]')).not.toBeNull();
  await act(async () => {
    svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 0, clientY: 50 }));
  });
  expect(revenue.querySelector('[data-chart-tip]')!.textContent).not.toContain('2026');
  await act(async () => {
    svg.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body }));
  });
  expect(revenue.querySelector('[data-chart-tip]')).toBeNull();
  expect(revenue.querySelector('[data-crosshair]')).toBeNull();
});

test('a chart marks the newest value in its colour, min and max in grey, each exact on the axis', async () => {
  await open('JPM');
  const ocf = chart('Operating CF');
  const marked = (kind: string) => ocf.querySelector(`[data-mark-label="${kind}"]`)!;
  expect(marked('now').textContent).toBe(ocf.querySelector('[data-chart-latest] .num')!.textContent);
  expect(marked('now').getAttribute('style')).toContain('var(--');
  expect(marked('max').getAttribute('class')).toContain('fill-slate-500');
  // the current value is the lowest one here, so no grey min
  expect(marked('min')).toBeNull();
  expect(chart('Revenue').querySelector('[data-mark-label="min"]')!.textContent).toMatch(/^\$\d+(\.\d+)?B$/);
  ['now', 'max'].forEach((kind) => expect(ocf.querySelector(`[data-mark="${kind}"]`)).not.toBeNull());
  // no tick label runs into a mark
  const ys = (selector: string) => Array.from(ocf.querySelectorAll(selector)).map((t) => Number(t.getAttribute('y')));
  ys('[data-mark-label]').forEach((y) => ys('[data-tick]').forEach((tick) => expect(Math.abs(tick - y)).toBeGreaterThanOrEqual(12)));
});
