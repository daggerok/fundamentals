/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { latestChange } from './chart-head';

test('a year column against the year before: percent for money, points for a percent metric', () => {
  const revenue = [{ periodKey: '2024-09-28', value: 391e9 }, { periodKey: '2025-09-27', value: 416e9 }];
  expect(latestChange(revenue, '$M')!.value).toBeCloseTo(6.39, 2);
  expect(latestChange(revenue, '$M')!.kind).toBe('pct');
  expect(latestChange(revenue, '$M')!.from).toBe('2024-09-28');
  const margin = [{ periodKey: '2024-09-28', value: 46.2 }, { periodKey: '2025-09-27', value: 46.9 }];
  expect(latestChange(margin, '%')).toEqual({ value: 46.9 - 46.2, kind: 'pp', from: '2024-09-28' });
});

test('a quarter against the same quarter a year before, not the quarter before', () => {
  const q = [
    { periodKey: '2024-12-28', value: 124e9 },
    { periodKey: '2025-03-29', value: 95e9 },
    { periodKey: '2025-06-28', value: 94e9 },
    { periodKey: '2025-09-27', value: 102e9 },
    { periodKey: '2025-12-27', value: 140e9 },
  ];
  const change = latestChange(q, '$M')!;
  expect(change.from).toBe('2024-12-28');
  expect(change.value).toBeCloseTo(12.9, 1);
});

test('an interim column against one of the same length a year before', () => {
  const i = [
    { periodKey: '2025-03-31|2025-01-01', value: 10 },
    { periodKey: '2025-06-30|2025-01-01', value: 20 },
    { periodKey: '2026-03-31|2026-01-01', value: 11 },
    { periodKey: '2026-06-30|2026-01-01', value: 25 },
  ];
  expect(latestChange(i, '$M')!.from).toBe('2025-06-30|2025-01-01');
});

test('no change without a year before, from a zero or negative base, or without numbers', () => {
  expect(latestChange([{ periodKey: '2025-09-27', value: 5 }], '$M')).toBeNull();
  expect(latestChange([{ periodKey: '2021-09-25', value: 5 }, { periodKey: '2025-09-27', value: 5 }], '$M')).toBeNull();
  expect(latestChange([{ periodKey: '2024-09-28', value: -3 }, { periodKey: '2025-09-27', value: 5 }], '$M')).toBeNull();
  expect(latestChange([{ periodKey: '2024-09-28', value: 0 }, { periodKey: '2025-09-27', value: 5 }], 'x')).toBeNull();
  expect(latestChange([{ periodKey: '2024-09-28', value: 3 }, { periodKey: '2025-09-27', value: null }], '$M')).toBeNull();
  expect(latestChange([], '$M')).toBeNull();
});
