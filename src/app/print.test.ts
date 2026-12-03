/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { PRINT_COLUMNS, printFrom } from './print';

test('the newest twelve columns are printed, all of them when they fit', () => {
  expect(PRINT_COLUMNS).toBe(12);
  expect(printFrom(20)).toBe(8);
  expect(printFrom(12)).toBe(0);
  expect(printFrom(3)).toBe(0);
  expect(printFrom(0)).toBe(0);
  expect(printFrom(81, 12)).toBe(69);
  expect(printFrom(5, 0)).toBe(4);
});
