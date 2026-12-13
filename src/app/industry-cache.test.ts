/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The statements by industry on the cached SEC files (financial review F17): the industry from the SIC code of the
// cache wrapper, the rows of a bank (JPM, WFC), an insurer (MET, PRU) and a REIT (O) pinned to their 10-K values, and
// two industrial companies (AAPL, MSFT) unchanged
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { proc, type Processed } from './process';
import { SEC, sectionsFor } from './statements';

const log = console.log;
beforeAll(() => {
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
});

const file = (ticker: string) => join(__dirname, '..', '..', 'data', 'fundamentals', `${ticker}.json`);
const doc = (ticker: string) => JSON.parse(readFileSync(file(ticker), 'utf8'));
const load = (ticker: string, mode: 'Y' | 'Q' = 'Y') => {
  const d = doc(ticker);
  return proc(d.facts, mode, false, ticker, d.sic);
};
const at = (pd: Processed, key: string, label: string) => (pd.computedSeries[key] || pd.metricSeries[key])?.find((d) => pd.getLabel(d.periodKey) === label);
const M = 1e6;
const cached = ['JPM', 'WFC', 'MET', 'PRU', 'O', 'AAPL', 'MSFT'].every((t) => existsSync(file(t)));

describe.if(cached)('statements by industry on the cache', () => {
  test('the industry comes from the SIC code of the cache wrapper', () => {
    expect(doc('JPM')).toMatchObject({ sic: '6021', sicDescription: 'National Commercial Banks' });
    expect(load('JPM').industry).toEqual({ kind: 'bank', by: 'sic', sic: 6021 });
    expect(load('WFC').industry.kind).toBe('bank');
    expect(load('MET').industry).toEqual({ kind: 'insurer', by: 'sic', sic: 6311 });
    expect(load('PRU').industry.kind).toBe('insurer');
    expect(load('O').industry).toEqual({ kind: 'reit', by: 'sic', sic: 6798 });
    expect(load('AAPL').industry).toEqual({ kind: null, by: 'sic', sic: 3571 });
    expect(load('MSFT').industry).toEqual({ kind: null, by: 'sic', sic: 7372 });
  });

  test('JPM FY2025: net interest income, noninterest income, provision, noninterest expense, efficiency, loans and deposits', () => {
    const pd = load('JPM');
    expect(at(pd, 'netInterestIncome', '2025')!.value).toBe(95_443 * M);
    expect(at(pd, 'noninterestIncome', '2025')!.value).toBe(87_004 * M);
    // revenue = the two incomes (its Revenues tag says the same)
    expect(at(pd, 'revenue', '2025')!.value).toBe(182_447 * M);
    expect(at(pd, 'provisionForCreditLosses', '2025')!.value).toBe(14_212 * M);
    expect(at(pd, 'noninterestExpense', '2025')!.value).toBe(95_640 * M);
    expect(at(pd, 'efficiencyRatio', '2025')!.value).toBeCloseTo((95_640 / 182_447) * 100, 9);
    // loans net of the allowance, the CECL tag of the later years
    expect(at(pd, 'loans', '2025')).toMatchObject({ value: 1_467_664 * M, src: { concept: 'FinancingReceivableExcludingAccruedInterestAfterAllowanceForCreditLoss' } });
    expect(at(pd, 'deposits', '2025')!.value).toBe(2_559_320 * M);
    expect(at(pd, 'loansToDeposits', '2025')!.value).toBeCloseTo((1_467_664 / 2_559_320) * 100, 9);
  });

  test('JPM quarterly: a quarter of its own, the TTM column sums the flows; deposits are a balance, none at TTM', () => {
    const pd = load('JPM', 'Q');
    expect(at(pd, 'netInterestIncome', '2026 Q3')!.value).toBe(27_036 * M);
    expect(at(pd, 'provisionForCreditLosses', '2026 Q3')!.value).toBe(2_743 * M);
    expect(at(pd, 'netInterestIncome', 'TTM')!.value).toBe(102_908 * M);
    expect(at(pd, 'provisionForCreditLosses', 'TTM')!.value).toBe(12_420 * M);
    expect(at(pd, 'deposits', '2026 Q3')!.value).toBe(2_780_793 * M);
    expect(at(pd, 'deposits', 'TTM')!.value ?? null).toBeNull();
  });

  test('WFC: the same rows; a release of reserves is a negative provision (FY2021)', () => {
    const pd = load('WFC');
    expect(at(pd, 'provisionForCreditLosses', '2021')!.value).toBe(-4_155 * M);
    expect(at(pd, 'loans', '2021')!.value).toBe(882_904 * M);
    expect(at(pd, 'loansToDeposits', '2021')!.value).toBeCloseTo((882_904 / 1_482_479) * 100, 9);
    expect(at(pd, 'netInterestIncome', '2025')!.value).toBe(47_484 * M);
    expect(at(pd, 'efficiencyRatio', '2025')!.value).toBeCloseTo((54_842 / 83_699) * 100, 9);
  });

  test('MET and PRU FY2025: premiums, net investment income, benefits and claims, the approximate loss ratio', () => {
    const met = load('MET');
    expect(at(met, 'premiumsEarned', '2025')!.value).toBe(49_779 * M);
    expect(at(met, 'netInvestmentIncome', '2025')!.value).toBe(22_559 * M);
    expect(at(met, 'benefitsAndClaims', '2025')!.value).toBe(49_718 * M);
    expect(at(met, 'benefitsLossesAndExpenses', '2025')!.value).toBe(72_423 * M);
    expect(at(met, 'lossRatio', '2025')!.value).toBeCloseTo((49_718 / 49_779) * 100, 9);
    const pru = load('PRU');
    expect(at(pru, 'premiumsEarned', '2025')!.value).toBe(30_797 * M);
    // a life insurer pays out more than its premiums: above 100%
    expect(at(pru, 'lossRatio', '2025')!.value).toBeCloseTo((35_224 / 30_797) * 100, 9);
  });

  test('O FY2024: FFO (approx.) = net income + D&A - gains on sale of property, per share, real estate', () => {
    const pd = load('O');
    expect(at(pd, 'netIncome', '2024')!.value).toBe(860_772_000);
    expect(at(pd, 'depreciation', '2024')!.value).toBe(2_395_644_000);
    expect(at(pd, 'gainOnSaleOfRealEstate', '2024')).toMatchObject({ value: 117_275_000, src: { concept: 'GainLossOnSaleOfProperties' } });
    expect(at(pd, 'ffo', '2024')!.value).toBe(860_772_000 + 2_395_644_000 - 117_275_000);
    expect(at(pd, 'ffoPerShare', '2024')!.value).toBeCloseTo(3_139_141_000 / 891_511_000, 9);
    expect(at(pd, 'realEstateAssets', '2024')!.value).toBe(50_913_972_000);
  });

  test('AAPL and MSFT: industrial, the SEC sections and their numbers as before', () => {
    expect(sectionsFor(load('AAPL').industry.kind).slice(0, SEC.length)).toEqual(SEC);
    expect(sectionsFor(load('AAPL').industry.kind)).toHaveLength(SEC.length + 1);
    const aapl = load('AAPL');
    expect(at(aapl, 'revenue', '2026')!.value).toBe(478_834 * M);
    expect(at(aapl, 'ebitda', '2026')!.value).toBe(171_486 * M);
    expect(at(aapl, 'fcf', '2026')!.value).toBe(136_056 * M);
    const msft = load('MSFT');
    expect(sectionsFor(msft.industry.kind).slice(0, SEC.length)).toEqual(SEC);
    expect(sectionsFor(msft.industry.kind)).toHaveLength(SEC.length + 1);
    expect(at(msft, 'netIncome', '2025')!.value).toBe(101_832 * M);
    expect(at(msft, 'grossMargin', '2025')!.value).toBeCloseTo(68.8237423861652, 9);
  });
});
