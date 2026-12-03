/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { BOX_MAX, boxMax } from './box-max';

test('the box leaves room for the rest of its card and one gutter, whole pixels, never under 16 rem', () => {
  // a phone card: a two-line head, padding, border and the "No data" line (154 px), the 16 px gutter of a phone
  expect(boxMax(154, 16)).toBe('max(16rem, calc(var(--main-h, 100dvh) - 170px))');
  expect(boxMax(109.4, 24)).toBe('max(16rem, calc(var(--main-h, 100dvh) - 134px))');
  expect(boxMax(100, Number.NaN)).toBe('max(16rem, calc(var(--main-h, 100dvh) - 100px))');
});

test('not measured yet (or a broken measure): the 7 rem rule', () => {
  expect(boxMax(null, 16)).toBe(BOX_MAX);
  expect(boxMax(Number.NaN, 16)).toBe(BOX_MAX);
  expect(boxMax(-3, 16)).toBe(BOX_MAX);
  expect(BOX_MAX).toBe('max(16rem, calc(var(--main-h, 100dvh) - 7rem))');
});
