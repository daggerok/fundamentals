/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import {
  TTM_KEY,
  averageBalance,
  chartLine,
  chartPoints,
  DEFAULT_Q_LINE,
  derivedKind,
  isQuarterKey,
  isYearKey,
  newestQuarter,
  trailingQuarters,
  trailingSum,
  yearEarlier,
  yearsEarlier,
} from './quarters';

// AAPL's columns of fiscal 2025 and 2026 in Q mode (52/53-week quarters ending on Saturdays)
const QUARTERS = ['2024-12-28', '2025-03-29', '2025-06-28', '2025-09-27', '2025-12-27', '2026-03-28', '2026-06-27', '2026-09-26'];
const YEARS = ['2024-09-28|FY', '2025-09-27|FY', '2026-09-26|FY'];

describe('column keys', () => {
  test('a quarter is its end date, a fiscal year ends in |FY, TTM is neither', () => {
    expect(isQuarterKey('2026-06-27')).toBe(true);
    expect(isQuarterKey('2026-09-26|FY')).toBe(false);
    expect(isQuarterKey(TTM_KEY)).toBe(false);
    expect(isYearKey('2026-09-26|FY')).toBe(true);
    expect(isYearKey('2026-09-26')).toBe(false);
  });

  test('the newest quarter is the newest end date, not a year or TTM', () => {
    expect(newestQuarter([...QUARTERS, ...YEARS, TTM_KEY])).toBe('2026-09-26');
    expect(newestQuarter(YEARS)).toBeUndefined();
  });
});

describe('trailing twelve months', () => {
  test('the quarter and the three before it, when each is one quarter after the other', () => {
    expect(trailingQuarters(QUARTERS, '2026-06-27')).toEqual(['2025-09-27', '2025-12-27', '2026-03-28', '2026-06-27']);
  });

  test('fewer than 4 quarters, a gap in the filings or a key that is no quarter: none', () => {
    expect(trailingQuarters(QUARTERS, '2025-06-28')).toBeNull();
    // 2025-09-27 (the Q4) missing: 2025-06-28 to 2025-12-27 is two quarters
    expect(trailingQuarters(QUARTERS.filter((q) => q !== '2025-09-27'), '2026-03-28')).toBeNull();
    expect(trailingQuarters(QUARTERS, '2026-09-26|FY')).toBeNull();
  });

  test('the sum needs all 4 numbers (AAPL revenue to 2026-06-27: 466,823 = 102,466 + 143,756 + 111,184 + 109,417)', () => {
    expect(trailingSum([102466, 143756, 111184, 109417])).toBe(466823);
    expect(trailingSum([102466, undefined, 111184, 109417])).toBeNull();
    expect(trailingSum([102466, 143756, 111184])).toBeNull();
    expect(trailingSum([102466, NaN, 111184, 109417])).toBeNull();
  });
});

describe('opening balance one fiscal year earlier', () => {
  test('a quarter looks among quarters 52 or 53 weeks back, a year among years', () => {
    expect(yearEarlier(QUARTERS, '2026-06-27')).toBe('2025-06-28');
    expect(yearEarlier(YEARS, '2026-09-26|FY')).toBe('2025-09-27|FY');
    expect(yearEarlier([...QUARTERS, ...YEARS], '2026-09-26')).toBe('2025-09-27');
    expect(yearEarlier(QUARTERS, '2025-06-28')).toBeUndefined();
  });

  test('n fiscal years back (CAGR): 52 and 53 week years drift a few days, a gap year gives none', () => {
    const years = ['2020-09-26', '2021-09-25', '2022-09-24', '2023-09-30', '2024-09-28', '2025-09-27'];
    expect(yearsEarlier(years, '2025-09-27', 3)).toBe('2022-09-24');
    expect(yearsEarlier(years, '2025-09-27', 5)).toBe('2020-09-26');
    expect(yearsEarlier(years, '2025-09-27', 1)).toBe(yearEarlier(years, '2025-09-27'));
    expect(yearsEarlier(years.filter((y) => y !== '2022-09-24'), '2025-09-27', 3)).toBeUndefined();
    expect(yearsEarlier(YEARS, '2026-09-26|FY', 1)).toBe('2025-09-27|FY');
  });

  test('the average needs both balances (AAPL equity 65,830 and 107,520)', () => {
    expect(averageBalance(65830, 107520)).toBe(86675);
    expect(averageBalance(undefined, 107520)).toBeNull();
    expect(averageBalance(65830, null)).toBeNull();
  });
});

describe('charts', () => {
  const series = [...QUARTERS.slice(-2), '2026-09-26|FY', TTM_KEY].map((periodKey) => ({ periodKey, value: 1 }));

  test('Q mode charts draw quarters only (U20): no fiscal year, no TTM on the quarterly line', () => {
    expect(chartPoints(series, 'Q').map((point) => point.periodKey)).toEqual(['2026-06-27', '2026-09-26']);
  });

  test('Y and I modes keep every point', () => {
    expect(chartPoints(series, 'Y')).toBe(series);
    expect(chartPoints(series, 'I')).toBe(series);
  });
});

describe('derived marks', () => {
  test('a Q4 as the year minus nine months, a Q4 EPS as net income over shares, else none', () => {
    expect(derivedKind({ _derivedFrom: { fy: {}, minus: {} } })).toBe('fyMinus9m');
    expect(derivedKind({ _derivedFrom: { netIncome: {}, shares: {} } })).toBe('perShare');
    // a 10-Q quarter as the difference of two year-to-date totals keeps its look
    expect(derivedKind({ _derivedFrom: { ytd: {}, minus: {} } })).toBeUndefined();
    expect(derivedKind(undefined)).toBeUndefined();
  });
});

describe('chartLine', () => {
  const quarters: Array<{ periodKey: string; value?: number | null }> = [{ periodKey: '2026-06-27' }, { periodKey: '2026-09-26|FY' }, { periodKey: '2026-09-26' }, { periodKey: TTM_KEY }];
  const ttm = [{ periodKey: '2026-06-27', value: null }, { periodKey: '2026-09-26', value: 5 }];
  test('Q mode draws the TTM line by default choice, and the quarters when asked', () => {
    expect(chartLine(quarters, ttm, 'Q', 'TTM')).toEqual({ points: ttm, ttm: true });
    expect(chartLine(quarters, ttm, 'Q', 'Q')).toEqual({ points: [quarters[0]!, quarters[2]!], ttm: false });
    expect(DEFAULT_Q_LINE).toBe('TTM');
  });
  test('a row without a TTM line and the other modes draw the row itself', () => {
    expect(chartLine(quarters, undefined, 'Q', 'TTM').ttm).toBe(false);
    expect(chartLine(quarters, [{ periodKey: '2026-09-26', value: null }], 'Q', 'TTM')).toEqual({ points: [quarters[0]!, quarters[2]!], ttm: false });
    expect(chartLine(quarters, ttm, 'Y', 'TTM')).toEqual({ points: quarters, ttm: false });
  });
});
