/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The verdict of each row (owner 2026-12-04, plan reports/2026-12-04-fundamentals-verdicts-plan.md): the rules on made-up
// companies, then real ones from the published cache
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cachedAt } from '../cache-at';
import type { Industry, IndustryKind } from './industry';
import { hasQuarterlyReports } from './period';
import { proc, type Point, type Processed } from './process';
import { INDUSTRY_SECTIONS, SEC } from './statements';
import { band, verdictOf, type VerdictInput } from './verdict';
import { isLowMargin, ruleOf } from './verdict-rules';

const INDUSTRIAL: IndustryKind = { kind: null, by: null };

/** a company of fiscal years ending each September 30, `rows` oldest first */
function annual(rows: Record<string, (number | null)[]>, industry: IndustryKind = INDUSTRIAL, nm: Record<string, (string | undefined)[]> = {}): Processed {
  const n = Math.max(...Object.values(rows).map((r) => r.length));
  const keys = Array.from({ length: n }, (_, i) => `${2026 - n + 1 + i}-09-30`);
  const series = (key: string): Point[] =>
    rows[key]!.map((value, i) => ({ label: keys[i]!.slice(0, 4), value, periodKey: keys[i]!, ...(nm[key]?.[i] ? { nm: nm[key]![i] } : {}) }));
  const metricSeries = Object.fromEntries(Object.keys(rows).map((k) => [k, series(k)]));
  return { metricSeries, computedSeries: {}, ttmSeries: {}, periodKeys: keys, getLabel: (k: string) => k.slice(0, 4), industry } as unknown as Processed;
}
const fy = (rows: Record<string, (number | null)[]>, industry?: IndustryKind, nm?: Record<string, (string | undefined)[]>): VerdictInput => ({ annual: annual(rows, industry, nm), quarterly: null });
const v = (key: string, input: VerdictInput) => verdictOf(key, input);

test('every row of every industry has a rule or an explicit no verdict', () => {
  const missing: string[] = [];
  const check = (sections: typeof SEC, industry: IndustryKind) => {
    for (const s of sections) for (const m of [...s.metrics, ...(s.computed || [])]) if (!ruleOf(m.key, industry)) missing.push(`${industry.kind ?? 'industrial'}:${m.key}`);
  };
  check(SEC, INDUSTRIAL);
  for (const kind of Object.keys(INDUSTRY_SECTIONS) as Industry[]) check(INDUSTRY_SECTIONS[kind], { kind, by: 'sic' });
  expect(missing).toEqual([]);
});

test('a band: higher is better when good > weak, lower is better otherwise; the bounds belong to the better side', () => {
  expect([band(15, 15, 5), band(14.9, 15, 5), band(5, 15, 5), band(4.9, 15, 5)]).toEqual(['good', 'soso', 'soso', 'weak']);
  expect([band(0.5, 0.5, 1.5), band(0.6, 0.5, 1.5), band(1.5, 0.5, 1.5), band(1.6, 0.5, 1.5)]).toEqual(['good', 'soso', 'soso', 'weak']);
});

describe('growth of an amount', () => {
  test('good: +5% on the year and no fall over 3 years; so-so in between; weak revenue at -5% or falling in both windows', () => {
    expect(v('revenue', fy({ revenue: [100, 104, 108, 120] }))).toMatchObject({ verdict: 'good', reason: 'growth', params: { g1: 11.1 } });
    expect(v('revenue', fy({ revenue: [100, 104, 108, 110] })).verdict).toBe('soso');
    expect(v('revenue', fy({ revenue: [100, 104, 108, 102] })).verdict).toBe('weak');
    // -2% this year after 3 years of growth is not weak
    expect(v('revenue', fy({ revenue: [90, 95, 100, 98] })).verdict).toBe('soso');
    // -2% on a 3-year fall is
    expect(v('revenue', fy({ revenue: [110, 105, 100, 98] })).verdict).toBe('weak');
  });

  test('profit: a loss is weak at once, a shrinking loss so-so, a turn to profit good; a fall needs -15% and a 3-year fall', () => {
    expect(v('netIncome', fy({ netIncome: [10, 8, 5, -3] }))).toMatchObject({ verdict: 'weak', reason: 'loss' });
    expect(v('netIncome', fy({ netIncome: [10, -8, -5, -3] }))).toMatchObject({ verdict: 'soso', reason: 'lossShrinking' });
    expect(v('netIncome', fy({ netIncome: [10, -8, -5, 4] }))).toMatchObject({ verdict: 'good', reason: 'turnedProfitable' });
    expect(v('netIncome', fy({ netIncome: [100, 104, 108, 95] })).verdict).toBe('soso');
    expect(v('netIncome', fy({ netIncome: [120, 110, 100, 80] })).verdict).toBe('weak');
  });

  test('one year of history is no verdict', () => {
    expect(v('revenue', fy({ revenue: [100] }))).toMatchObject({ verdict: 'none', reason: 'short' });
  });
});

test('growth rows on their level, from the line of their base: YoY and CAGR', () => {
  expect(v('revenueGrowth', fy({ revenue: [100, 104, 108, 112] }))).toMatchObject({ verdict: 'soso', reason: 'growthLevel', params: { value: 3.7 } });
  expect(v('revenueCagr3', fy({ revenue: [100, 108, 116, 126] }))).toMatchObject({ verdict: 'good', params: { value: 8 } });
  expect(v('netIncomeCagr3', fy({ netIncome: [100, 95, 90, 85] })).verdict).toBe('weak');
  expect(v('netIncomeGrowth', fy({ netIncome: [10, 8, -2, 3] }))).toMatchObject({ verdict: 'good', reason: 'turnedProfitable' });
});

describe('levels', () => {
  test('weak needs the year before weak too, else so-so; a floor is weak at once', () => {
    expect(v('roe', fy({ roe: [20, 18, 16, 6] }))).toMatchObject({ verdict: 'soso', reason: 'weakOnlyNow', params: { prev: 16 } });
    expect(v('roe', fy({ roe: [20, 18, 7, 6] }))).toMatchObject({ verdict: 'weak', reason: 'level' });
    expect(v('interestCoverage', fy({ interestCoverage: [20, 18, 16, 1.2] }))).toMatchObject({ verdict: 'weak', reason: 'floor' });
    // lower is better
    expect(v('netDebtToEbitda', fy({ netDebtToEbitda: [1, 1.2, 1.4, 0.4] })).verdict).toBe('good');
    expect(v('debtToEquity', fy({ debtToEquity: [2, 2.1, 1.9, 1.7] })).verdict).toBe('weak');
  });

  test('a margin more than 3 points under its 5-year median goes one step down, never from weak to better', () => {
    expect(v('opMargin', fy({ opMargin: [24, 25, 24, 26, 25, 20] }))).toMatchObject({ verdict: 'soso', reason: 'belowMedian', params: { median: 25 } });
    expect(v('opMargin', fy({ opMargin: [24, 25, 24, 26, 25, 23] })).verdict).toBe('good');
  });

  test('lower margin floors for thin-margin trade (SIC 5331: a 3% net margin is good)', () => {
    expect(isLowMargin(5331)).toBe(true);
    expect(isLowMargin(3571)).toBe(false);
    expect(v('netMargin', fy({ netMargin: [2.9, 3, 3.1, 3.2] }, { kind: null, by: 'sic', sic: 5331 })).verdict).toBe('good');
    expect(v('netMargin', fy({ netMargin: [2.9, 3, 3.1, 3.2] }, { kind: null, by: 'sic', sic: 3571 })).verdict).toBe('soso');
  });
});

test('own history: gross margin under its median, days over theirs; one odd year is so-so', () => {
  expect(v('grossMargin', fy({ grossMargin: [40, 41, 40, 42, 41, 40.5] }))).toMatchObject({ verdict: 'good', reason: 'history', params: { median: 41 } });
  expect(v('grossMargin', fy({ grossMargin: [40, 41, 40, 42, 41, 38.5] })).verdict).toBe('soso');
  expect(v('grossMargin', fy({ grossMargin: [40, 41, 40, 42, 36, 35] })).verdict).toBe('weak');
  expect(v('dso', fy({ dso: [40, 41, 40, 60] }))).toMatchObject({ verdict: 'soso', reason: 'weakOnlyNow' });
  expect(v('dso', fy({ dso: [40, 41, 40, 41.5] })).verdict).toBe('good');
});

test('sums over 3 years: cash conversion and payout; a loss with cash coming in is so-so, a payout without free cash flow weak', () => {
  const rows = { ocf: [80, 90, 100, 110], netIncome: [70, 80, 90, 100], capex: [20, 20, 20, 20], dividendsPaid: [30, 30, 40, 40], shareRepurchase: [0, 10, 10, 20], cashConversion: [1.1, 1.1, 1.1, 1.1], payoutFcf: [50, 50, 50, 50] };
  // (90 + 100 + 110) / (80 + 90 + 100) = 1.11
  expect(v('cashConversion', fy(rows))).toMatchObject({ verdict: 'good', reason: 'sum3', params: { value: 1.11 } });
  // (40 + 50 + 60) / (70 + 80 + 90) = 62.5%
  expect(v('payoutFcf', fy(rows))).toMatchObject({ verdict: 'good', params: { value: 62.5 } });
  expect(v('cashConversion', fy({ ...rows, netIncome: [-1, -5, -5, -5] }))).toMatchObject({ verdict: 'soso', reason: 'lossCashPositive' });
  expect(v('payoutFcf', fy({ ...rows, capex: [200, 200, 200, 200] }))).toMatchObject({ verdict: 'weak', reason: 'payoutNoFcf' });
  expect(v('payoutFcf', fy({ ...rows, dividendsPaid: [0, 0, 0, 0], shareRepurchase: [0, 0, 0, 0] }))).toMatchObject({ verdict: 'none', reason: 'noPayout' });
});

test('net debt: net cash is good, else the verdict of net debt to EBITDA; negative equity: so-so equity, no verdict for ROE', () => {
  expect(v('netDebt', fy({ netDebt: [10, 5, -2], netDebtToEbitda: [1, 1, -0.1] }))).toMatchObject({ verdict: 'good', reason: 'netCash' });
  expect(v('netDebt', fy({ netDebt: [10, 50, 60], netDebtToEbitda: [3.5, 3.6, 3.8] }))).toMatchObject({ verdict: 'weak', reason: 'netDebtRatio', params: { ratio: 3.8 } });
  expect(v('equity', fy({ equity: [5, 2, -1] }))).toMatchObject({ verdict: 'soso', reason: 'negativeEquity' });
  expect(v('equity', fy({ equity: [5, 6, 7] })).verdict).toBe('none');
  expect(v('roe', fy({ roe: [20, 30, null] }, INDUSTRIAL, { roe: [undefined, undefined, 'negativeEquity'] }))).toMatchObject({ verdict: 'none', reason: 'negativeEquity' });
});

test('n/m read by meaning: no interest is no debt (good); negative EBITDA with net debt is weak, with net cash no verdict', () => {
  expect(v('interestCoverage', fy({ interestCoverage: [9, null] }, INDUSTRIAL, { interestCoverage: [undefined, 'noInterest'] }))).toMatchObject({ verdict: 'good', reason: 'noDebt' });
  const ebitda = { interestCoverage: [] as number[], netDebtToEbitda: [2, null] };
  expect(v('netDebtToEbitda', fy({ ...ebitda, netDebt: [5, 8] }, INDUSTRIAL, { netDebtToEbitda: [undefined, 'negativeEbitda'] }))).toMatchObject({ verdict: 'weak', reason: 'negativeEbitda' });
  expect(v('netDebtToEbitda', fy({ ...ebitda, netDebt: [5, -8] }, INDUSTRIAL, { netDebtToEbitda: [undefined, 'negativeEbitda'] }))).toMatchObject({ verdict: 'none', reason: 'nm' });
});

test('a row that stopped being reported long before the newest column has no verdict; rows without a rule say why', () => {
  const input = fy({ revenue: [100, 110, 120, 130, 140], interestCoverage: [9, 9, null, null, null] });
  expect(v('interestCoverage', input)).toMatchObject({ verdict: 'none', reason: 'stale' });
  expect(v('capex', input)).toMatchObject({ verdict: 'none', reason: 'noRule', params: { why: 'spending' } });
});

test('the industries: a bank ROA of 1% is good, a REIT\'s net income has no verdict, a utility\'s free cash flow neither', () => {
  expect(v('roa', fy({ roa: [1.1, 1.0, 1.05] }, { kind: 'bank', by: 'sic' })).verdict).toBe('good');
  expect(v('roa', fy({ roa: [1.1, 1.0, 1.05] })).verdict).not.toBe('good');
  expect(v('netIncome', fy({ netIncome: [1, 2, 3] }, { kind: 'reit', by: 'sic' }))).toMatchObject({ verdict: 'none', params: { why: 'industry' } });
  expect(v('fcf', fy({ fcf: [-1, -2, -3] }, { kind: 'utility', by: 'sic' }))).toMatchObject({ verdict: 'none', params: { why: 'industry' } });
});

// the published cache
const log = console.log;
beforeAll(() => {
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
});
const file = (ticker: string) => join(__dirname, '..', '..', 'data', 'fundamentals', `${ticker}.json`);
const companies = new Map<string, VerdictInput>();
const company = (ticker: string): VerdictInput => {
  if (!companies.has(ticker)) {
    const d = cachedAt(`${ticker}.json`);
    const y = proc(d.facts, 'Y', false, ticker, d.sic);
    companies.set(ticker, { annual: y, quarterly: hasQuarterlyReports(y.reporting.availableForms) ? proc(d.facts, 'Q', false, ticker, d.sic) : null });
  }
  return companies.get(ticker)!;
};
const cached = ['AAPL', 'ABBV', 'COST', 'TSM', 'JPM', 'O', 'NEE'].every((t) => existsSync(file(t)));

describe.skipIf(!cached)('the cache', () => {
  test('AAPL: judged on the TTM at its newest quarter; growth good, a current ratio near 1 so-so (not weak)', () => {
    const revenue = v('revenue', company('AAPL'));
    expect(revenue).toMatchObject({ verdict: 'good', basis: { kind: 'ttm', label: '2026 Q4' } });
    expect(revenue.params.g1).toBe(15.1);
    expect(v('currentRatio', company('AAPL')).verdict).toBe('soso');
    expect(v('netDebtToEbitda', company('AAPL')).verdict).toBe('good');
  });

  test('ABBV: negative equity after buybacks leaves ROE and Debt/Equity without a verdict, equity so-so', () => {
    expect(v('roe', company('ABBV'))).toMatchObject({ verdict: 'none', reason: 'negativeEquity' });
    expect(v('debtToEquity', company('ABBV'))).toMatchObject({ verdict: 'none', reason: 'negativeEquity' });
    expect(v('equity', company('ABBV'))).toMatchObject({ verdict: 'soso', reason: 'negativeEquity' });
  });

  test('COST: a 3% net margin is good for a retailer', () => {
    expect(v('netMargin', company('COST')).verdict).toBe('good');
  });

  test('TSM files no 10-Q: judged on its fiscal years', () => {
    expect(company('TSM').quarterly).toBeNull();
    expect(v('revenue', company('TSM'))).toMatchObject({ verdict: 'good', basis: { kind: 'fy' } });
  });

  test('JPM is judged as a bank, O as a REIT, NEE as a utility', () => {
    expect(v('roe', company('JPM'))).toMatchObject({ verdict: 'good', params: { good: 12, weak: 8 } });
    expect(v('netMargin', company('JPM')).params.why).toBe('industry');
    expect(v('netIncome', company('O')).params.why).toBe('industry');
    expect(v('ffo', company('O')).verdict).toBe('good');
    expect(v('fcf', company('NEE')).params.why).toBe('industry');
    expect(v('netDebtToEbitda', company('NEE')).params).toMatchObject({ good: 4.5, weak: 6 });
  });
});
