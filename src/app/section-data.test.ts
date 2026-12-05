/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { splitByData } from './section-data';

test('metrics split into the shown ones in their order and the names of the missing ones', () => {
  const rows = [{ label: 'Revenue', n: 1 }, { label: 'Cost of Revenue', n: 0 }, { label: 'Net Income', n: 2 }, { label: 'R&D', n: 0 }];
  expect(splitByData(rows, (m) => m.n > 0)).toEqual({ shown: [rows[0]!, rows[2]!], missing: ['Cost of Revenue', 'R&D'] });
  expect(splitByData([], () => true)).toEqual({ shown: [], missing: [] });
});

test('6-K data counts as Quarters when it has 4+ periods and the newest is within 18 months of the newest fact', async () => {
  const { freshInterim } = await import('./section-data');
  const tag = (rows: Array<{ form: string; end: string }>) => ({ 'ifrs-full': { Revenue: { units: { USD: rows } } } });
  const sixK = (ends: string[]) => ends.map((end) => ({ form: '6-K', end }));
  const annual = (end: string) => ({ form: '20-F', end });
  expect(freshInterim(tag([...sixK(['2024-06-30', '2024-12-31', '2025-06-30', '2025-09-30']), annual('2025-12-31')]))).toBe(true);
  // TSM: 6-K data ends 2021-06 while its 20-F runs to 2025
  expect(freshInterim(tag([...sixK(['2019-12-31', '2020-06-30', '2020-12-31', '2021-06-30']), annual('2025-12-31')]))).toBe(false);
  // too few periods to draw
  expect(freshInterim(tag([...sixK(['2025-06-30', '2025-09-30']), annual('2025-12-31')]))).toBe(false);
  expect(freshInterim(null)).toBe(true);
});
