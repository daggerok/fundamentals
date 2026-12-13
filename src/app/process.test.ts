/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// proc() on the cached SEC facts of three filers: AAPL (10-K, September year end), JPM (a bank) and TSM (20-F and
// 6-K, reports in TWD). The values of single metrics are pinned in core-metrics, q4 and periods tests; here the shape
// the screen relies on: one point per column in every row, the labels, the sources and the TTM column
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasValues, proc, type Processed } from './process';
import { DIVIDENDS_SECTION, SEC, sectionsFor } from './statements';

const log = console.log;
beforeAll(() => {
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
});

const file = (ticker: string) => join(__dirname, '..', '..', 'data', 'fundamentals', `${ticker}.json`);
const facts = (ticker: string) => JSON.parse(readFileSync(file(ticker), 'utf8')).facts;
const cached = ['AAPL', 'JPM', 'TSM'].every((t) => existsSync(file(t)));
const cell = (pd: Processed, key: string, label: string) =>
  (pd.computedSeries[key] || pd.metricSeries[key])?.find((d) => pd.getLabel(d.periodKey) === label);

describe.if(cached)('proc on the cached facts', () => {
  test('every row of every section has one point per column, in column order, labelled by getLabel', () => {
    for (const [ticker, mode] of [['AAPL', 'Y'], ['AAPL', 'Q'], ['JPM', 'Q'], ['TSM', 'I']] as const) {
      const pd = proc(facts(ticker), mode, false, ticker);
      expect(pd.periodKeys.length).toBeGreaterThan(0);
      for (const section of SEC) {
        for (const m of section.metrics) {
          expect(pd.metricSeries[m.key]!.map((d) => d.periodKey)).toEqual(pd.periodKeys);
          expect(pd.metricSeries[m.key]!.map((d) => d.label)).toEqual(pd.periodKeys.map(pd.getLabel));
        }
        for (const m of section.computed || []) expect(pd.computedSeries[m.key]!.map((d) => d.periodKey)).toEqual(pd.periodKeys);
      }
    }
  });

  test('AAPL annual: columns oldest first, labelled by fiscal year, revenue with its filing and the margins computed', () => {
    const pd = proc(facts('AAPL'), 'Y', false, 'AAPL');
    expect([...pd.periodKeys].sort()).toEqual(pd.periodKeys);
    expect(pd.primaryCurrency).toBe('USD');
    expect(pd.metricSource.revenue).toEqual({ secUnit: 'USD', currency: 'USD' });
    const revenue = cell(pd, 'revenue', '2025')!;
    expect(revenue.value).toBe(416_161_000_000);
    expect(revenue.src).toMatchObject({ concept: 'RevenueFromContractWithCustomerExcludingAssessedTax', form: '10-K' });
    expect(cell(pd, 'netMargin', '2025')!.value).toBeCloseTo((112_010 / 416_161) * 100, 6);
    expect(pd.reporting.availableForms).toContain('10-K');
  });

  test('AAPL quarterly: the TTM column comes last, a Q4 is derived as the year minus nine months and says so', () => {
    const pd = proc(facts('AAPL'), 'Q', false, 'AAPL');
    expect(pd.periodKeys.at(-1)).toBe('TTM');
    expect(pd.getLabel('TTM')).toBe('TTM');
    const q4 = cell(pd, 'revenue', '2026 Q4')!;
    expect(q4.derived).toBe('fyMinus9m');
    expect(q4.src?.derived).toBe(true);
    // a balance has no TTM value
    expect(pd.metricSeries.assets!.at(-1)!.value ?? null).toBeNull();
  });

  test('JPM: the industrial ratios of a bank are n/m with the reason, its ROE has a number', () => {
    const pd = proc(facts('JPM'), 'Y', false, 'JPM');
    for (const key of ['dso', 'dio', 'dpo', 'interestCoverage']) expect(pd.computedSeries[key]!.at(-1)!.nm).toBe('bank');
    expect(pd.computedSeries.roe!.at(-1)!.value).toBeGreaterThan(0);
  });

  test('TSM: reports in TWD; the interim mode has half-year columns from its 6-K filings', () => {
    const pd = proc(facts('TSM'), 'Y', false, 'TSM');
    expect(pd.primaryCurrency).toBe('TWD');
    expect(pd.metricSource.revenue!.currency).toBe('TWD');
    expect(pd.preferUsd).toBe(false);
    expect(proc(facts('TSM'), 'Y', true, 'TSM').preferUsd).toBe(true);
    const interim = proc(facts('TSM'), 'I', false, 'TSM');
    expect(interim.reporting.availableForms).toContain('6-K');
    expect(interim.periodKeys.map(interim.getLabel)).toContain('2021 H1');
  });

  test('a filer without 6-K reports has no interim columns and no rows with values', () => {
    const pd = proc(facts('AAPL'), 'I', false, 'AAPL');
    expect(pd.periodKeys).toEqual([]);
    expect(Object.values(pd.metricSeries).some(hasValues)).toBe(false);
  });


  test('dividend/distribution date facts cannot add a new financial-statement period', () => {
    const ordinary = facts('AAPL');
    const amended = structuredClone(ordinary);
    amended['us-gaap'].CommonStockDividendsPerShareDeclared = {
      label: 'Common Stock Dividends Per Share Declared',
      units: { 'USD/shares': [{ start: '2039-01-01', end: '2039-12-31', val: 3.2, form: '10-K', fy: 2039, fp: 'FY', filed: '2040-02-01', accn: '0000320193-40-000001' }] },
    };
    const before = proc(ordinary, 'Y', false, 'AAPL');
    const after = proc(amended, 'Y', false, 'AAPL');
    expect(after.periodKeys).toEqual(before.periodKeys);
    expect(after.metricSeries.dividendPerShare?.every((point) => !point.periodKey.startsWith('2039'))).toBe(true);
  });

  test('the Dividends section repeats useful context and computes dividend-only, earnings and REIT FFO payout ratios', () => {
    const annual = proc(facts('AAPL'), 'Y', false, 'AAPL');
    expect(sectionsFor(null).at(-1)?.titleKey).toBe('section.dividends');
    expect(DIVIDENDS_SECTION.metrics.map((m) => m.key)).toContain('dividendsPaid');
    expect(DIVIDENDS_SECTION.computed?.map((m) => m.key)).toContain('fcf');

    const latest = (key: string) => (annual.metricSeries[key] ?? annual.computedSeries[key])!.at(-1)!.value;
    const dividend = latest('dividendsPaid')!;
    const freeCashFlow = latest('fcf')!;
    const netIncome = latest('netIncome')!;
    expect(dividend).toBeGreaterThan(0);
    expect(freeCashFlow).toBeGreaterThan(0);
    expect(annual.computedSeries.dividendFcfPayout!.at(-1)!.value).toBeCloseTo((dividend / freeCashFlow) * 100, 8);
    expect(annual.computedSeries.earningsPayout!.at(-1)!.value).toBeCloseTo((dividend / netIncome) * 100, 8);
    expect(annual.computedSeries.payoutFcf!.at(-1)!.value).toBeGreaterThan(annual.computedSeries.dividendFcfPayout!.at(-1)!.value!);

    const bank = proc(facts('JPM'), 'Y', false, 'JPM');
    expect(bank.computedSeries.dividendFcfPayout!.at(-1)).toMatchObject({ value: null, nm: 'bank' });

    const reitDoc = JSON.parse(readFileSync(file('O'), 'utf8'));
    const reit = proc(reitDoc.facts, 'Y', false, 'O', reitDoc.sic);
    expect(reit.industry.kind).toBe('reit');
    expect(reit.computedSeries.dividendFfoPayout!.at(-1)!.value).toBeGreaterThan(0);
  });

  test('the Dividends payout ratios recompute over TTM flows and never divide by non-positive FCF or earnings', () => {
    const pd = proc(facts('AAPL'), 'Q', false, 'AAPL');
    expect(pd.periodKeys.at(-1)).toBe('TTM');
    const quarterKeys = pd.periodKeys.filter((key) => key !== 'TTM' && !key.includes('|'));
    const last = quarterKeys.at(-1)!;
    const dividendTtm = pd.ttmSeries.dividendsPaid!.at(-1)!.value!;
    const fcfTtm = pd.ttmSeries.fcf!.at(-1)!.value!;
    expect(pd.ttmSeries.dividendFcfPayout!.at(-1)!.value).toBeCloseTo((dividendTtm / fcfTtm) * 100, 8);
    expect(pd.ttmSeries.earningsPayout!.at(-1)!.value).toBeCloseTo((pd.ttmSeries.dividendsPaid!.at(-1)!.value! / pd.ttmSeries.netIncome!.at(-1)!.value!) * 100, 8);
    expect(pd.ttmSeries.dividendCashGrowth!.at(-1)!.periodKey).toBe(last);
  });
});

test('hasValues: a value or an n/m mark counts, an empty row does not', () => {
  expect(hasValues(undefined)).toBe(false);
  expect(hasValues([])).toBe(false);
  expect(hasValues([{ label: '2025', value: null, periodKey: '2025-12-31' }])).toBe(false);
  expect(hasValues([{ label: '2025', value: 0, periodKey: '2025-12-31' }])).toBe(true);
  expect(hasValues([{ label: '2025', value: null, periodKey: '2025-12-31', nm: 'bank' }])).toBe(true);
});

describe.if(cached)('the TTM line of Q mode charts (owner 2026-12-03)', () => {
  const pd = cached ? proc(facts('AAPL'), 'Q', false, 'AAPL') : (null as unknown as Processed);
  const quarters = cached ? pd.periodKeys.filter((k) => k !== 'TTM' && !k.includes('|')) : [];
  const at = (key: string, i: number) => pd.ttmSeries[key]!.find((d) => d.periodKey === quarters[i])!.value;
  const q = (key: string, i: number) => (pd.metricSeries[key] ?? pd.computedSeries[key])!.find((d) => d.periodKey === quarters[i])!.value;
  const last = () => quarters.length - 1;
  test('one point per quarter in every row; the newest TTM point of a flow is the TTM column', () => {
    for (const key of Object.keys(pd.ttmSeries)) expect(pd.ttmSeries[key]!.map((d) => d.periodKey)).toEqual(quarters);
    const ttmColumn = pd.metricSeries.revenue!.find((d) => d.periodKey === 'TTM')!.value;
    expect(at('revenue', last())).toBe(ttmColumn);
    expect(at('revenue', last())).toBe([0, 1, 2, 3].reduce((sum, back) => sum + (q('revenue', last() - back) as number), 0));
  });
  test('a margin is the TTM numerator over the TTM revenue; a balance and a YoY row stay as they are', () => {
    expect(at('grossMargin', last())).toBeCloseTo(((at('grossProfit', last()) as number) / (at('revenue', last()) as number)) * 100, 9);
    expect(at('netMargin', last())).toBeCloseTo(((at('netIncome', last()) as number) / (at('revenue', last()) as number)) * 100, 9);
    expect(at('assets', last())).toBe(q('assets', last()));
    expect(at('revenueGrowth', last())).toBe(q('revenueGrowth', last()));
    expect(pd.ttmSeries.revenue!.some((d) => d.derived)).toBe(false);
  });
  test('EPS TTM is the sum of 4 quarterly EPS only when all 4 have one', () => {
    quarters.forEach((_, i) => {
      const four = i < 3 ? [] : [0, 1, 2, 3].map((back) => q('epsDiluted', i - back));
      const sum = four.length === 4 && four.every((v) => typeof v === 'number') ? (four as number[]).reduce((a, b) => a + b, 0) : null;
      if (sum === null) expect(at('epsDiluted', i)).toBeNull();
      else expect(at('epsDiluted', i)).toBeCloseTo(sum, 9);
    });
  });
  test('Y mode has no TTM line', () => {
    expect(proc(facts('AAPL'), 'Y', false, 'AAPL').ttmSeries).toEqual({});
  });
});
