/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { isNewerCopy } from './newer-copy';

test('the published file replaces the saved copy only when it was fetched later', () => {
  expect(isNewerCopy('2026-12-24T03:00:00+00:00', '2026-12-01T03:00:00.000Z')).toBe(true);
  expect(isNewerCopy('2026-12-01T03:00:00+00:00', '2026-12-24T03:00:00.000Z')).toBe(false);
  expect(isNewerCopy('2026-12-01T03:00:00+00:00', '2026-12-01T03:00:00.000Z')).toBe(false);
});

test('a copy saved without a time is replaced; a file without one does not replace a dated copy', () => {
  expect(isNewerCopy(undefined, undefined)).toBe(true);
  expect(isNewerCopy(undefined, '2026-12-24T03:00:00.000Z')).toBe(false);
});
