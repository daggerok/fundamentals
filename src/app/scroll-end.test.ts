/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { endScrollLeft } from './scroll-end';

test('the right end of a wide table is its scroll width less the visible width', () => {
  expect(endScrollLeft(6075, 1374)).toBe(4701);
  expect(endScrollLeft(2162.4, 1374)).toBe(788);
});

test('a table narrower than its box stays at the start', () => {
  expect(endScrollLeft(800, 1374)).toBe(0);
  expect(endScrollLeft(0, 0)).toBe(0);
});
