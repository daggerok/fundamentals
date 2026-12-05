/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { hasOwnTtm, hasQuarterlyReports, pageMode, isPeriod, lineOf, modeOf, periodOf, periodOff, shownPeriod, type Period, type PeriodScope } from './period';

const all: Period[] = ['Y', 'Q', 'TTM'];
const offs = (s: PeriodScope) => all.map((p) => periodOff(p, s));

test('Quarters and TTM are the quarterly data, or the recent 6-K columns of a company with no 10-Q; Annual keeps the line', () => {
  expect(all.map((p) => modeOf(p))).toEqual(['Y', 'Q', 'Q']);
  expect(all.map((p) => modeOf(p, { interim: true, quarterly: false }))).toEqual(['Y', 'I', 'I']);
  expect(all.map((p) => modeOf(p, { interim: true, quarterly: true }))).toEqual(['Y', 'Q', 'Q']);
  expect(all.map((p) => lineOf(p, 'TTM'))).toEqual(['TTM', 'Q', 'TTM']);
  expect(all.map((p) => lineOf(p, 'Q'))).toEqual(['Q', 'Q', 'TTM']);
  // the interim columns show as Quarters
  expect([periodOf('Y', 'Q'), periodOf('Q', 'Q'), periodOf('Q', 'TTM'), periodOf('I', 'TTM')]).toEqual(['Y', 'Q', 'TTM', 'Q']);
  expect(all.every(isPeriod)).toBe(true);
  expect([isPeriod('A'), isPeriod('I'), isPeriod(null), isPeriod('quarterly')]).toEqual([false, false, false, false]);
});

test('the navbar: Quarters need 10-Q or recent 6-K, TTM needs 10-Q and is only for the charts of one company', () => {
  // AAPL: 10-Q
  expect(offs({ interim: false, quarterly: true })).toEqual([null, null, null]);
  // SHEL: recent 6-K, no 10-Q: Quarters are its 6-K columns, they do not sum to a TTM
  expect(offs({ interim: true, quarterly: false })).toEqual([null, null, 'interim-ttm']);
  // TSM: 6-K data in SEC ends 2021, no 10-Q
  expect(offs({ interim: false, quarterly: false })).toEqual([null, 'no-quarterly', 'no-quarterly']);
  expect(offs({ interim: false, quarterly: true, table: true })).toEqual([null, null, 'table-ttm']);
  expect(offs({ interim: true, quarterly: true, compare: true })).toEqual([null, null, 'compare-ttm']);
  // what the switch marks: TTM where it does not apply shows as Quarters
  expect(shownPeriod('TTM', { interim: false, quarterly: true, table: true })).toBe('Q');
  expect(shownPeriod('TTM', { interim: true, quarterly: false })).toBe('Q');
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
  expect(offs(chart(true))).toEqual([null, null, null]);
  expect(offs(chart(false))).toEqual([null, null, 'balance-ttm']);
  expect(offs(chart(true, ['Q', 'Y']))).toEqual(['no-data', 'no-data', null]);
  asked.length = 0;
  expect(shownPeriod('Y', chart(false))).toBe('Y');
  expect(asked).toEqual([]);
  expect(shownPeriod('TTM', chart(false))).toBe('Q');
  // a company switch off wins before the chart is asked
  asked.length = 0;
  expect(periodOff('Q', { ...chart(true), interim: false, quarterly: false })).toBe('no-quarterly');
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

test('the page draws Quarters from 10-Q, else from recent 6-K, else Annual; a saved I from before is Quarters', () => {
  const us = { interim: false, quarterly: true };
  const stale6K = { interim: false, quarterly: false };
  const fresh6K = { interim: true, quarterly: false };
  expect(pageMode('Q', us)).toBe('Q');
  expect(pageMode('I', us)).toBe('Q');
  expect(pageMode('Q', stale6K)).toBe('Y');
  expect(pageMode('Q', fresh6K)).toBe('I');
  expect(pageMode('I', fresh6K)).toBe('I');
  expect(pageMode('Y', fresh6K)).toBe('Y');
});
