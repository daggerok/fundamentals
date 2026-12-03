/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { radioStep, tabStop } from './radio-keys';

test('the Tab stop is the chosen option, or the first one that can be chosen', () => {
  expect(tabStop(3, 1)).toBe(1);
  expect(tabStop(3, -1)).toBe(0);
  // Interim chosen but switched off for this company: Annual takes the stop
  expect(tabStop(3, 2, (i) => i === 2)).toBe(0);
  expect(tabStop(2, 0, (i) => i === 0)).toBe(1);
  expect(tabStop(2, 0, () => true)).toBe(-1);
});

test('arrows step and wrap, Home and End jump, a switched-off option is skipped', () => {
  expect(radioStep(3, 0, 'ArrowRight')).toBe(1);
  expect(radioStep(3, 0, 'ArrowDown')).toBe(1);
  expect(radioStep(3, 2, 'ArrowRight')).toBe(0);
  expect(radioStep(3, 0, 'ArrowLeft')).toBe(2);
  expect(radioStep(3, 1, 'ArrowUp')).toBe(0);
  expect(radioStep(3, 1, 'Home')).toBe(0);
  expect(radioStep(3, 1, 'End')).toBe(2);
  const noInterim = (i: number) => i === 2;
  expect(radioStep(3, 1, 'ArrowRight', noInterim)).toBe(0);
  expect(radioStep(3, 0, 'ArrowLeft', noInterim)).toBe(1);
  expect(radioStep(3, 0, 'End', noInterim)).toBe(1);
});

test('other keys and a group with one choice leave the focus where it is', () => {
  expect(radioStep(3, 0, 'Enter')).toBeNull();
  expect(radioStep(3, 0, 'Tab')).toBeNull();
  expect(radioStep(1, 0, 'ArrowRight')).toBeNull();
  expect(radioStep(3, 0, 'ArrowRight', (i) => i !== 0)).toBeNull();
  expect(radioStep(0, 0, 'Home')).toBeNull();
});
