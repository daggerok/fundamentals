/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { chartScale, lineRuns, nearestIndex, niceStep, periodPositions, smoothPath, xLabelIndexes } from './chart-scale';

/** `n` points spread evenly over `w` px */
const even = (n: number, w: number) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : (i * w) / (n - 1)));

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
  expect(xLabelIndexes(even(20, 400), 30)).toEqual([1, 3, 5, 7, 9, 11, 13, 15, 17, 19]);
  // 80 quarterly points over 400 px, labels 46 px wide: every 11 points, the newest always labelled
  const q = xLabelIndexes(even(80, 400), 46);
  expect(q[q.length - 1]).toBe(79);
  expect(q[1]! - q[0]!).toBe(11);
  // wide enough: every point
  expect(xLabelIndexes(even(5, 400), 30)).toEqual([0, 1, 2, 3, 4]);
  expect(xLabelIndexes(even(1, 400), 30)).toEqual([0]);
  expect(xLabelIndexes(even(0, 400), 30)).toEqual([]);
});

test('points sit by their period: missing years stay a gap, a quarter key and an interim key count by their end', () => {
  // JPM share buybacks: 2008 to 2010 reported, 2011 to 2013 not, 2014 on again
  const keys = ['2008-12-31', '2009-12-31', '2010-12-31', '2014-12-31', '2015-12-31', '2016-12-31'];
  const x = periodPositions(keys);
  expect(x[0]).toBe(0);
  expect(x[5]).toBe(1);
  // the gap of 2011 to 2013 is four times a year wide, not one step like the others
  expect((x[3]! - x[2]!) / (x[1]! - x[0]!)).toBeCloseTo(4, 1);
  expect(periodPositions(['2025-06-28|FY', '2026-06-27|FY'])).toEqual([0, 1]);
  expect(periodPositions(['2025-06-30|2025-01-01', '2026-06-30|2026-01-01'])).toEqual([0, 1]);
  // no date or one date: by the index
  expect(periodPositions(['TTM', 'x', 'y'])).toEqual([0, 0.5, 1]);
  expect(periodPositions(['2026-01-01'])).toEqual([0]);
});

test('labels on a time axis: a gap of years spreads them out, the newest always labelled', () => {
  const x = periodPositions(['2008-12-31', '2009-12-31', '2010-12-31', '2014-12-31', '2015-12-31', '2016-12-31']).map((u) => u * 240);
  // a year is 30 px here, labels 30 px wide plus 8: every other year where they are dense, each one after the gap
  expect(xLabelIndexes(x, 30)).toEqual([0, 2, 3, 5]);
});

test('the pointer picks the nearest point by its own x', () => {
  const x = [0, 30, 60, 180, 210];
  expect(nearestIndex(x, -5)).toBe(0);
  expect(nearestIndex(x, 44)).toBe(1);
  expect(nearestIndex(x, 130)).toBe(3);
  expect(nearestIndex(x, 999)).toBe(4);
});

/** the numbers of a path: [x, y] pairs in order (M, then the two control points and the end of each C) */
const pairs = (d: string): number[][] => Array.from(d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)).map((m) => [Number(m[1]), Number(m[2])]);

test('the smooth line goes through every point; two points give a straight line, none an empty path', () => {
  expect(smoothPath([], [])).toBe('');
  expect(smoothPath([0, 10], [5, 7])).toBe('M0,5 L10,7');
  const xs = [0, 10, 20, 30, 40];
  const ys = [50, 40, 45, 20, 20];
  const p = pairs(smoothPath(xs, ys));
  // M, then 3 pairs per segment: its end is every third pair
  expect([p[0], p[3], p[6], p[9], p[12]]).toEqual(xs.map((x, i) => [x, ys[i]!]));
});

test('the smooth line never swings past its points: the control points of a segment stay between its ends', () => {
  const xs = [0, 10, 20, 30, 40, 50];
  const ys = [100, 90, 20, 18, 60, 60];
  const p = pairs(smoothPath(xs, ys));
  for (let i = 0; i < xs.length - 1; i++) {
    const lo = Math.min(ys[i]!, ys[i + 1]!);
    const hi = Math.max(ys[i]!, ys[i + 1]!);
    for (const [, y] of [p[1 + i * 3]!, p[2 + i * 3]!]) {
      expect(y!).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(y!).toBeLessThanOrEqual(hi + 1e-9);
    }
  }
  // the flat run from 40 to 50 stays flat
  expect(p[14]![1]).toBe(60);
  expect(p[13]![1]).toBe(60);
});

test('a line breaks where a period is missing, not where a fiscal year end moves a little', () => {
  const years = (...ys: number[]) => ys.map((y) => `${y}-12-31|FY`);
  expect(lineRuns(years(2007, 2008, 2009, 2010, 2011, 2012, 2016, 2017, 2018))).toEqual([[0, 5], [6, 8]]);
  expect(lineRuns(years(2007, 2008, 2009, 2010))).toEqual([[0, 3]]);
  // a quarter missing
  expect(lineRuns(['2023-03-31', '2023-06-30', '2023-09-30', '2024-03-31', '2024-06-30', '2024-09-30'])).toEqual([[0, 2], [3, 5]]);
  // 52/53-week fiscal years
  expect(lineRuns(['2020-09-26', '2021-09-25', '2022-09-24', '2023-09-30'])).toEqual([[0, 3]]);
  // a fiscal year end moved from December to March: one 15-month year, then years again
  expect(lineRuns(['2018-12-31', '2019-12-31', '2020-12-31', '2022-03-31', '2023-03-31', '2024-03-31'])).toEqual([[0, 5]]);
  // two points, no date, unparsable
  expect(lineRuns(['2020-12-31', '2024-12-31'])).toEqual([[0, 1]]);
  expect(lineRuns(['a', 'b', 'c'])).toEqual([[0, 2]]);
  expect(lineRuns(['2020-12-31', 'x', '2022-12-31'])).toEqual([[0, 2]]);
  // an isolated point between two gaps is a run of its own
  expect(lineRuns(years(2005, 2006, 2007, 2011, 2015, 2016, 2017))).toEqual([[0, 2], [3, 3], [4, 6]]);
});
