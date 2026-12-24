/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { coveredTick, labelPositions, valueMarks } from './value-marks';

const text = (v: number) => `${Math.round(v)}`;
const said = (series: Array<Array<number | null>>) => valueMarks(series, text).map((m) => `${m.kind}:${m.text}`);

test('the newest value of a series, then the lowest and the highest of the chart', () => {
  expect(said([[3, -5, 9, 4]])).toEqual(['now:4', 'min:-5', 'max:9']);
});

test('a min or max that reads like the current value is left out', () => {
  expect(said([[1, 5, 9]])).toEqual(['now:9', 'min:1']);
  expect(said([[9, 5, 1.2, 1]])).toEqual(['now:1', 'max:9']);
  expect(said([[7, 7, 7]])).toEqual(['now:7']);
});

test('a current value per series, one min and max; missing values are skipped', () => {
  expect(valueMarks([[1, 8, null], [null, 4, 6]], text).map((m) => [m.kind, m.v, m.series])).toEqual([
    ['now', 8, 0], ['now', 6, 1], ['min', 1, null],
  ]);
  expect(said([[null, null]])).toEqual([]);
});

test('labels keep the gap, stay inside and keep their order', () => {
  expect(labelPositions([10, 100], 12, 0, 200)).toEqual([10, 100]);
  expect(labelPositions([52, 50], 12, 0, 200)).toEqual([62, 50]);
  expect(labelPositions([200, 195, 198], 12, 0, 200)).toEqual([200, 176, 188]);
});

test('a tick next to a label is covered', () => {
  expect(coveredTick(50, [55], 12)).toBe(true);
  expect(coveredTick(50, [62], 12)).toBe(false);
});
