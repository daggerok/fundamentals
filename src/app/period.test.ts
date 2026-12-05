/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { hasOwnTtm, hasQuarterlyReports, pageMode, isPeriod, lineOf, modeOf, periodOf, periodOff, shownPeriod, type Period, type PeriodScope } from './period';

const all: Period[] = ['Y', 'Q', 'TTM', 'I'];
const offs = (s: PeriodScope) => all.map((p) => periodOff(p, s));

test('Quarters and TTM are both the quarterly data; Annual and Interim keep the line of the quarterly charts', () => {
  expect(all.map(modeOf)).toEqual(['Y', 'Q', 'Q', 'I']);
  expect(all.map((p) => lineOf(p, 'TTM'))).toEqual(['TTM', 'Q', 'TTM', 'TTM']);
  expect(all.map((p) => lineOf(p, 'Q'))).toEqual(['Q', 'Q', 'TTM', 'Q']);
  expect([periodOf('Y', 'Q'), periodOf('Q', 'Q'), periodOf('Q', 'TTM'), periodOf('I', 'TTM')]).toEqual(['Y', 'Q', 'TTM', 'I']);
  expect(all.every(isPeriod)).toBe(true);
  expect([isPeriod('A'), isPeriod(null), isPeriod('quarterly')]).toEqual([false, false, false]);
});

test('the navbar: Interim needs 6-K, Quarters and TTM need 10-Q, TTM is only for the charts of one company', () => {
  // AAPL: 10-Q, no 6-K
  expect(offs({ interim: false, quarterly: true })).toEqual([null, null, null, 'no-interim']);
  // a foreign company: 6-K, no 10-Q
  expect(offs({ interim: true, quarterly: false })).toEqual([null, 'no-quarterly', 'no-quarterly', null]);
  expect(offs({ interim: false, quarterly: true, table: true })).toEqual([null, null, 'table-ttm', 'no-interim']);
  expect(offs({ interim: true, quarterly: true, compare: true })).toEqual([null, null, 'compare-ttm', null]);
  // what the switch marks: TTM where it does not apply shows as Quarters
  expect(shownPeriod('TTM', { interim: false, quarterly: true, table: true })).toBe('Q');
  expect(shownPeriod('TTM', { interim: false, quarterly: true })).toBe('TTM');
  expect(shownPeriod('Y', { interim: false, quarterly: true, table: true })).toBe('Y');
});

test('the big view of a chart: a balance has no TTM of its own, a period without data is off; each is asked only when needed', () => {
  const asked: string[] = [];
  const chart = (ownTtm: boolean, without: Period[] = []): PeriodScope => ({
    interim: true,
    quarterly: true,
    chart: { ownTtm: () => (asked.push('ttm'), ownTtm), has: (p) => (asked.push(p), !without.includes(p)) },
  });
  expect(offs(chart(true))).toEqual([null, null, null, null]);
  expect(offs(chart(false))).toEqual([null, null, 'balance-ttm', null]);
  expect(offs(chart(true, ['I', 'Y']))).toEqual(['no-data', null, null, 'no-data']);
  asked.length = 0;
  expect(shownPeriod('Y', chart(false))).toBe('Y');
  expect(asked).toEqual([]);
  expect(shownPeriod('TTM', chart(false))).toBe('Q');
  // a company switch off wins before the chart is asked
  asked.length = 0;
  expect(periodOff('I', { ...chart(true), interim: false })).toBe('no-interim');
  expect(asked).toEqual([]);
});

test('10-Q reports: a company that files them, a 6-K filer, no company yet', () => {
  expect(hasQuarterlyReports(['10-K', '10-Q', '8-K'])).toBe(true);
  expect(hasQuarterlyReports(['20-F', '6-K'])).toBe(false);
  expect(hasQuarterlyReports(null)).toBe(true);
  expect(hasQuarterlyReports(undefined)).toBe(true);
});

test('own TTM: a flow sums 4 quarters (differs), a balance is the quarter itself (the same), no TTM values is none', () => {
  const q = (values: (number | null)[]) => values.map((value, i) => ({ periodKey: `2026-0${i + 1}-28`, value }));
  const quarters = [...q([10, 11, 12, 13]), { periodKey: '2026-04-28|FY', value: 46 }];
  expect(hasOwnTtm(quarters, q([null, null, null, 46]))).toBe(true);
  expect(hasOwnTtm(quarters, q([10, 11, 12, 13]))).toBe(false);
  expect(hasOwnTtm(quarters, q([null, null, null, null]))).toBe(false);
  expect(hasOwnTtm(quarters, undefined)).toBe(false);
});

test('the page draws Annual for a period the company has not got, else the chosen one', () => {
  const us = { interim: false, quarterly: true };
  const foreign20F = { interim: false, quarterly: false };
  const sixK = { interim: true, quarterly: false };
  expect(pageMode('Q', us)).toBe('Q');
  expect(pageMode('I', us)).toBe('Y');
  expect(pageMode('Q', foreign20F)).toBe('Y');
  expect(pageMode('Q', sixK)).toBe('Y');
  expect(pageMode('I', sixK)).toBe('I');
  expect(pageMode('Y', foreign20F)).toBe('Y');
});
