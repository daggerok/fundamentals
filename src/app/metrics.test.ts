/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import {
  BANK_NM,
  cagr,
  daysOf,
  ffoOf,
  financialKind,
  growth,
  isBankFacts,
  isInsurerFacts,
  minus,
  netDebtOf,
  over,
  overAverageEquity,
  percentOf,
  plus,
  shareGrowth,
  shareholderReturn,
} from './metrics';

describe('ratios: null when an input is missing, n/m when the denominator is zero or negative', () => {
  test('over', () => {
    expect(over(30, 120, 'negativeIncome')).toEqual({ value: 0.25 });
    expect(over(-30, 120, 'negativeIncome')).toEqual({ value: -0.25 });
    expect(over(30, 0, 'negativeIncome')).toEqual({ value: null, nm: 'negativeIncome' });
    expect(over(30, -5, 'noInterest')).toEqual({ value: null, nm: 'noInterest' });
    expect(over(null, 120, 'negativeIncome')).toEqual({ value: null });
    expect(over(30, undefined, 'negativeIncome')).toEqual({ value: null });
    expect(over(Number.NaN, 120, 'negativeIncome')).toEqual({ value: null });
  });

  test('return on average equity: n/m when either end is zero or negative, empty without an opening balance', () => {
    // AAPL FY2026: 132,175 / ((73,733 + 112,093) / 2)
    expect(overAverageEquity(132175, 73733, 112093).value).toBeCloseTo(1.4226, 4);
    // ABBV FY2025: 3,325 to -3,270 would average 27.5 and give 15,367%
    expect(overAverageEquity(4226, 3325, -3270)).toEqual({ value: null, nm: 'negativeEquity' });
    expect(overAverageEquity(4226, -10, 3325)).toEqual({ value: null, nm: 'negativeEquity' });
    // the first year: a negative closing balance is n/m (F11), a positive one has no average
    expect(overAverageEquity(4226, null, -3270)).toEqual({ value: null, nm: 'negativeEquity' });
    expect(overAverageEquity(4226, undefined, 3325)).toEqual({ value: null });
    expect(overAverageEquity(null, 3325, 3325)).toEqual({ value: null });
  });

  test('growth over the same period a year earlier (AAPL FY2026 revenue 478,834 over 416,161 = +15.06%)', () => {
    expect(growth(478834, 416161).value).toBeCloseTo(0.1506, 4);
    expect(growth(80, 100)).toEqual({ value: -0.19999999999999996 });
    // a loss turning into a profit has no growth rate
    expect(growth(50, -20)).toEqual({ value: null, nm: 'negativeBase' });
    expect(growth(50, 0)).toEqual({ value: null, nm: 'negativeBase' });
    // a profit turning into a loss is a fall of more than 100%
    expect(growth(-20, 50).value).toBeCloseTo(-1.4, 10);
    expect(growth(50, null)).toEqual({ value: null });
  });

  test('dilution: share count growth, n/m when one count is over 20 times the other (a year tagged in thousands)', () => {
    // AAPL FY2026 diluted weighted shares 14,720 after 15,005: -1.9%
    expect(shareGrowth(14720, 15005).value).toBeCloseTo(-0.019, 3);
    // the IPO year of LYFT: preferred converted, +974% is real
    expect(shareGrowth(10.74, 1).value).toBeCloseTo(9.74, 10);
    // MRK FY2011: thousands against units
    expect(shareGrowth(3_094_000_000, 3_094_000)).toEqual({ value: null, nm: 'shareScale' });
    expect(shareGrowth(3_094_000, 3_094_000_000)).toEqual({ value: null, nm: 'shareScale' });
    expect(shareGrowth(100, 0)).toEqual({ value: null, nm: 'negativeBase' });
    expect(shareGrowth(null, 100)).toEqual({ value: null });
  });

  test('CAGR: (last / first)^(1/years) - 1, n/m when either end is zero or negative', () => {
    expect(cagr(121, 100, 2).value).toBeCloseTo(0.1, 10);
    expect(cagr(100, 100, 5).value).toBeCloseTo(0, 10);
    expect(cagr(-5, 100, 3)).toEqual({ value: null, nm: 'cagrSign' });
    expect(cagr(100, -5, 3)).toEqual({ value: null, nm: 'cagrSign' });
    expect(cagr(100, 0, 3)).toEqual({ value: null, nm: 'cagrSign' });
    expect(cagr(100, null, 3)).toEqual({ value: null });
    expect(cagr(100, 50, 0)).toEqual({ value: null });
  });

  test('days a balance stands for: receivables 36 over revenue 365 = 36 days', () => {
    expect(daysOf(36, 365, 365, 'negativeRevenue').value).toBeCloseTo(36, 10);
    expect(daysOf(36, 0, 365, 'negativeRevenue')).toEqual({ value: null, nm: 'negativeRevenue' });
    expect(daysOf(null, 365, 365, 'negativeCost')).toEqual({ value: null });
  });

  test('percentOf keeps null and n/m', () => {
    expect(percentOf({ value: 0.125 })).toEqual({ value: 12.5 });
    expect(percentOf({ value: null, nm: 'negativeBase' })).toEqual({ value: null, nm: 'negativeBase' });
    expect(percentOf({ value: null })).toEqual({ value: null });
  });
});

describe('amounts', () => {
  test('minus and plus need both sides (FCF, FCF - SBC, net debt, EBITDA)', () => {
    expect(minus(111482, 12715)).toBe(98767);
    expect(minus(100, null)).toBeNull();
    expect(plus(133050, 11698)).toBe(144748);
    expect(plus(undefined, 5)).toBeNull();
  });

  test('net debt subtracts short-term investments unless the cash line holds them or they are not tagged', () => {
    // AAPL FY2026 style: debt 100, cash 30, current marketable securities 20
    expect(netDebtOf(100, 30, 20, false)).toBe(50);
    expect(netDebtOf(100, 30, 20, true)).toBe(70);
    expect(netDebtOf(100, 30, null, false)).toBe(70);
    expect(netDebtOf(100, null, 20, false)).toBeNull();
    expect(netDebtOf(null, 30, 20, false)).toBeNull();
  });

  test('shareholder return: dividends + buybacks, a missing one counts as 0 while the other is tagged', () => {
    expect(shareholderReturn(15, 90)).toBe(105);
    expect(shareholderReturn(15, undefined)).toBe(15);
    expect(shareholderReturn(null, 90)).toBe(90);
    expect(shareholderReturn(null, undefined)).toBeNull();
  });
});

describe('banks and brokers (F17)', () => {
  const facts = (rows: object[]) => ({ 'us-gaap': { NoninterestIncome: { units: { USD: rows } } } });
  test('a positive NoninterestIncome over a full year marks a bank', () => {
    expect(isBankFacts(facts([{ start: '2025-01-01', end: '2025-12-31', val: 28_000_000_000, form: '10-K' }]))).toBe(true);
  });

  test('IDR: a small negative NoninterestIncome in 10-Q quarters only is no bank; no tag is no bank', () => {
    expect(isBankFacts(facts([{ start: '2023-04-01', end: '2023-06-30', val: -18756, form: '10-Q' }]))).toBe(false);
    expect(isBankFacts(facts([{ start: '2023-01-01', end: '2023-12-31', val: -61253, form: '10-K' }]))).toBe(false);
    expect(isBankFacts({ 'us-gaap': { Revenues: { units: { USD: [] } } } })).toBe(false);
    expect(isBankFacts(null)).toBe(false);
  });

  test('the industrial ratios are the ones a bank shows n/m for; growth, SBC and dilution stay', () => {
    for (const key of ['ebitda', 'netDebtToEbitda', 'dso', 'dio', 'dpo', 'fcfMargin', 'interestCoverage']) expect(BANK_NM.has(key)).toBe(true);
    for (const key of ['revenueGrowth', 'netIncomeGrowth', 'revenueCagr3', 'dilution', 'roe', 'roa', 'fcf']) expect(BANK_NM.has(key)).toBe(false);
  });
});

describe('insurers (F17)', () => {
  const REVENUE = ['Revenues'];
  const year = (accn: string, val: number) => ({ accn, start: '2025-01-01', end: '2025-12-31', val, form: '10-K' });
  const facts = (premiums: object[], revenue: object[] = [], extra: Record<string, object> = {}) => ({
    'us-gaap': { PremiumsEarnedNet: { units: { USD: premiums } }, Revenues: { units: { USD: revenue } }, ...extra },
  });

  test('net premiums earned of at least half of the revenue of the same filing make an insurer (MET, PRU)', () => {
    expect(isInsurerFacts(facts([year('a', 45_000)], [year('a', 70_000)]), REVENUE)).toBe(true);
    expect(isInsurerFacts(facts([year('a', 45_000)]), REVENUE)).toBe(true);
    expect(financialKind(facts([year('a', 45_000)], [year('a', 70_000)]), REVENUE)).toBe('insurer');
  });

  test('small premiums beside a larger business, quarters only or no tag: no insurer', () => {
    expect(isInsurerFacts(facts([year('a', 1_000)], [year('a', 70_000)]), REVENUE)).toBe(false);
    expect(isInsurerFacts(facts([{ ...year('a', 45_000), start: '2025-10-01' }]), REVENUE)).toBe(false);
    expect(isInsurerFacts(facts([year('a', -5)]), REVENUE)).toBe(false);
    expect(isInsurerFacts({ 'us-gaap': {} }, REVENUE)).toBe(false);
    expect(financialKind({ 'us-gaap': {} }, REVENUE)).toBeNull();
  });

  test('a bank that also books premiums stays a bank', () => {
    const both = facts([year('a', 45_000)], [year('a', 70_000)], { NoninterestIncome: { units: { USD: [year('a', 20_000)] } } });
    expect(financialKind(both, REVENUE)).toBe('bank');
  });
});

test('FFO (approx.): net income + D&A - gains on sale, a missing gain counts 0, a loss adds; no value without net income or D&A', () => {
  expect(ffoOf(1_000, 2_400, 150)).toBe(3_250);
  expect(ffoOf(1_000, 2_400, null)).toBe(3_400);
  expect(ffoOf(1_000, 2_400, -50)).toBe(3_450);
  expect(ffoOf(null, 2_400, 150)).toBeNull();
  expect(ffoOf(1_000, undefined, 150)).toBeNull();
});
