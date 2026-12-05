/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { keyDays, pickInterimKeys } from './interim';

test('6-K columns under Quarters: three months when there are 4+, else half-years, else all', () => {
  const q = ['2024-06-30|2024-04-01', '2024-09-30|2024-07-01', '2024-12-31|2024-10-01', '2025-03-31|2025-01-01'];
  const h = ['2024-06-30|2024-01-01', '2024-12-31|2024-07-01', '2025-06-30|2025-01-01', '2025-12-31|2025-07-01'];
  const nine = ['2024-09-30|2024-01-01'];
  expect(pickInterimKeys([...q, ...h, ...nine].sort())).toEqual(q);
  expect(pickInterimKeys([...h, ...nine, q[0]!].sort())).toEqual(h);
  expect(pickInterimKeys([...nine, q[0]!])).toEqual([...nine, q[0]!]);
  expect(keyDays('2024-06-30|2024-04-01')).toBe(90);
  expect(keyDays('2024-06-30|')).toBeNull();
});
