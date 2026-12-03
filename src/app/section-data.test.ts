/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { emptyReason, hasInterimReports, splitByData } from './section-data';

test('mode I is open only for a company that files 6-K reports, and for no company yet', () => {
  expect(hasInterimReports(['10-K', '10-Q', '8-K'])).toBe(false);
  expect(hasInterimReports(['20-F', '6-K'])).toBe(true);
  expect(hasInterimReports([])).toBe(false);
  expect(hasInterimReports(null)).toBe(true);
  expect(hasInterimReports(undefined)).toBe(true);
});

test('an empty section in mode I of a company without 6-K says so; any other empty section says no data', () => {
  expect(emptyReason('I', false)).toBe('no-interim');
  expect(emptyReason('I', true)).toBe('no-data');
  expect(emptyReason('Y', false)).toBe('no-data');
  expect(emptyReason('Q', true)).toBe('no-data');
});

test('metrics split into the shown ones in their order and the names of the missing ones', () => {
  const rows = [{ label: 'Revenue', n: 1 }, { label: 'Cost of Revenue', n: 0 }, { label: 'Net Income', n: 2 }, { label: 'R&D', n: 0 }];
  expect(splitByData(rows, (m) => m.n > 0)).toEqual({ shown: [rows[0]!, rows[2]!], missing: ['Cost of Revenue', 'R&D'] });
  expect(splitByData([], () => true)).toEqual({ shown: [], missing: [] });
});
