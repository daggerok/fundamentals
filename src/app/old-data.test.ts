/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { oldDataEnd } from './old-data';

test('the newest period is old only past 548 days', () => {
  const now = new Date('2026-07-02T00:00:00Z');
  expect(oldDataEnd('2024-12-31', now)).toBeNull(); // 548 days
  expect(oldDataEnd('2024-12-30', now)).toBe('2024-12-30');
  expect(oldDataEnd('2025-12-31', now)).toBeNull();
  expect(oldDataEnd(undefined, now)).toBeNull();
});
