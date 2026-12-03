/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { chartScale, niceStep, xLabelIndexes } from './chart-scale';

test('nice steps are 1, 2 or 5 times a power of ten, at or above the rough step', () => {
  expect(niceStep(83)).toBe(100);
  expect(niceStep(24)).toBe(50);
  expect(niceStep(20)).toBe(20);
  expect(niceStep(1.04e11)).toBe(2e11);
  expect(niceStep(0.13)).toBe(0.2);
  expect(niceStep(0.05)).toBe(0.05);
  expect(niceStep(0)).toBe(1);
  expect(niceStep(Number.NaN)).toBe(1);
});

test('all positive values start at zero, no negative tick under them (AAPL revenue, millions)', () => {
  const s = chartScale([24_006e6, 65_225e6, 416_161e6, 478_834e6]);
  expect(s.ticks).toEqual([0, 1e11, 2e11, 3e11, 4e11, 5e11]);
  expect(s.min).toBe(0);
  expect(s.zero).toBe(false);
});

test('values that change sign get zero on the axis and a zero line (JPM operating cash flow)', () => {
  const s = chartScale([-147_782e6, -42_012e6, 13_714e6, 71_936e6, 107_119e6]);
  expect(s.ticks).toEqual([-2e11, -1e11, 0, 1e11, 2e11]);
  expect(s.ticks).toContain(0);
  expect(s.zero).toBe(true);
});

test('all negative values end at zero on top', () => {
  const s = chartScale([-3, -7.5, -12]);
  expect(s.max).toBe(0);
  expect(s.min).toBe(-15);
  expect(s.zero).toBe(true);
});

test('small fractions keep exact ticks, a flat or empty series still has an axis', () => {
  expect(chartScale([0.12, 0.31, 0.58]).ticks).toEqual([0, 0.2, 0.4, 0.6]);
  expect(chartScale([0.1, 0.3]).ticks).toEqual([0, 0.1, 0.2, 0.3]);
  expect(chartScale([0, 0]).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  expect(chartScale([]).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  expect(chartScale([5, 5, 5]).ticks).toEqual([0, 1, 2, 3, 4, 5]);
  expect(chartScale([5, Number.NaN, 3]).max).toBe(5);
});

test('every tick lies on the step and the top tick covers the largest value by less than one step', () => {
  for (const values of [[1, 99], [3.3, 47], [1234, 98765], [-5, 12345]]) {
    const s = chartScale(values);
    const step = s.ticks[1]! - s.ticks[0]!;
    expect(s.max).toBeGreaterThanOrEqual(Math.max(...values));
    expect(s.max - Math.max(...values)).toBeLessThan(step);
    expect(s.ticks.length).toBeGreaterThanOrEqual(3);
    expect(s.ticks.length).toBeLessThanOrEqual(11);
  }
});

test('period labels are counted back from the newest and never touch', () => {
  // 20 annual points over 400 px, labels 30 px wide: one label every 2 points
  expect(xLabelIndexes(20, 400, 30)).toEqual([1, 3, 5, 7, 9, 11, 13, 15, 17, 19]);
  // 80 quarterly points over 400 px, labels 46 px wide: every 11 points, the newest always labelled
  const q = xLabelIndexes(80, 400, 46);
  expect(q[q.length - 1]).toBe(79);
  expect(q[1]! - q[0]!).toBe(11);
  // wide enough: every point
  expect(xLabelIndexes(5, 400, 30)).toEqual([0, 1, 2, 3, 4]);
  expect(xLabelIndexes(1, 400, 30)).toEqual([0]);
  expect(xLabelIndexes(0, 400, 30)).toEqual([]);
});
