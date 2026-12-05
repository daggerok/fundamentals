/// <reference types="bun" />
/// <reference lib="esnext" />
// The height in view between the sticky navbar and the fixed footer (ui/useViewHeight.ts)
import { expect, test } from 'bun:test';
import { viewHeight } from './useViewHeight';

test('the window less the navbar and the footer, whole pixels, never below zero', () => {
  expect(viewHeight(1114, 88, 16)).toBe(1010);
  expect(viewHeight(800.4, 120.2, 24)).toBe(656);
  expect(viewHeight(100, 120, 24)).toBe(0);
});
