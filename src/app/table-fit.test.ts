/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { MIN_STICKY, tableFit } from './table-fit';

test('a table that fits keeps its natural layout; nothing measured is no fit', () => {
  expect(tableFit(1300, 250, 90, 10)).toBeNull();
  expect(tableFit(0, 250, 90, 10)).toBeNull();
  expect(tableFit(300, 0, 90, 10)).toBeNull();
  expect(tableFit(300, 200, 0, 10)).toBeNull();
  expect(tableFit(300, 200, 90, 0)).toBeNull();
});

test('a wide desktop table: the names keep their width, the pinned column takes the rest after whole columns', () => {
  const fit = tableFit(1000, 250, 90, 20)!;
  expect(fit).toEqual({ sticky: 1000 - 8 * 90, col: 90, shown: 8, wrap: false });
  // at the right end the first visible period starts at the pinned edge: the room right of it holds whole columns
  expect((1000 - fit.sticky) % fit.col).toBe(0);
});

test('a phone: the long names wrap so two whole periods fit, never a column half under the names', () => {
  // 308 px box, names 230 px wide, periods 84.4 px: one period beside the names would be all, so the names wrap
  const fit = tableFit(308, 230, 84.4, 12)!;
  expect(fit.col).toBe(85);
  expect(fit.shown).toBe(2);
  expect(fit.sticky).toBe(308 - 2 * 85);
  expect(fit.sticky).toBeGreaterThanOrEqual(MIN_STICKY);
  expect(fit.wrap).toBe(true);
});

test('a very narrow box shows one period; a box narrower than a period plus a column keeps the natural layout', () => {
  expect(tableFit(200, 230, 85, 12)).toEqual({ sticky: 115, col: 85, shown: 1, wrap: true });
  expect(tableFit(140, 230, 85, 12)).toBeNull();
});

test('never more periods than there are: wrapped names and every period in view', () => {
  expect(tableFit(300, 260, 90, 2)).toEqual({ sticky: 120, col: 90, shown: 2, wrap: true });
});
