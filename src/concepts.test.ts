/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { CON, REVENUE_TOTALS, extractRows } from './concepts';
import { type DataMode, detectPrimaryCurrency, extractMetric, normalizeFacts, revenueCheck } from './data-utils';

// Expected values are the cached SEC facts in data/fundamentals (values in USD unless said otherwise).

function load(ticker: string): any | null {
  const url = new URL(`../data/fundamentals/${ticker}.json`, import.meta.url);
  return existsSync(url) ? normalizeFacts(JSON.parse(readFileSync(url, 'utf8'))) : null;
}

/** The rows proc() in main.tsx shows: preferUsd off (the default), issuer currency preferred. */
function rows(ticker: string, mode: DataMode = 'Y', withTicker = true) {
  const facts = load(ticker);
  if (!facts) return null;
  const preference = { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) };
  return extractRows(facts, mode, preference, withTicker ? ticker : undefined);
}

const at = (list: any[] | undefined, periodKey: string) => list?.find((row) => row._periodKey === periodKey);

describe('revenue: Revenues of the newest filing is the total, else its largest alias (F1)', () => {
  test('MA FY2018 and FY2019 show net revenue, the gross contract revenue is a warning', () => {
    const ma = rows('MA');
    if (!ma) return;
    expect(at(ma.revenue, '2019-12-31')).toMatchObject({ val: 16883000000, _concept: 'Revenues' });
    expect(at(ma.revenue, '2019-12-31')._otherTags).toEqual([
      { concept: 'RevenueFromContractWithCustomerExcludingAssessedTax', val: 24980000000 },
    ]);
    expect(at(ma.revenue, '2018-12-31')).toMatchObject({ val: 14950000000, _concept: 'Revenues' });
  });

  test('VST FY2021, D FY2022 and FCX FY2022 show the reported Revenues', () => {
    const vst = rows('VST');
    const d = rows('D');
    const fcx = rows('FCX');
    if (!vst || !d || !fcx) return;
    expect(at(vst.revenue, '2021-12-31').val).toBe(12077000000);
    expect(at(d.revenue, '2022-12-31').val).toBe(13938000000);
    expect(at(fcx.revenue, '2022-12-31').val).toBe(22780000000);
  });

  test('ALLY keeps its total: Revenues is the larger tag there, fee revenue is not a warning', () => {
    const ally = rows('ALLY');
    if (!ally) return;
    expect(at(ally.revenue, '2025-12-31')).toMatchObject({ val: 7914000000, _concept: 'Revenues' });
    expect(at(ally.revenue, '2025-12-31')._otherTags).toBeUndefined();
  });

  test('BLK: the contract tag is the total (ticker override), Revenues is a part', () => {
    const blk = rows('BLK');
    const unnamed = rows('BLK', 'Y', false);
    if (!blk || !unnamed) return;
    expect(at(blk.revenue, '2022-12-31')).toMatchObject({
      val: 17873000000,
      _concept: 'RevenueFromContractWithCustomerExcludingAssessedTax',
    });
    expect(at(unnamed.revenue, '2022-12-31').val).toBe(11061000000);
    expect(at(blk.revenue, '2025-12-31').val).toBe(24216000000);
  });

  test('Revenues below half of the largest alias is a part or a scale error, not the total', () => {
    const pg = rows('PG');
    const finv = rows('FINV');
    if (!pg || !finv) return;
    expect(at(pg.revenue, '2012-06-30')).toMatchObject({ val: 82006000000, _concept: 'SalesRevenueNet' }); // Revenues 28,400
    expect(at(finv.revenue, '2024-12-31').val).toBe(13065824000); // Revenues tagged in thousands: 13,065,824
  });

  test('quarters follow the same rule: MA 2019 Q3 is net revenue', () => {
    const ma = rows('MA', 'Q');
    if (!ma) return;
    expect(at(ma.revenue, '2019-09-30').val).toBe(4467000000);
  });

  for (const ticker of ['AAPL', 'MSFT']) {
    test(`${ticker}: every revenue value equals the old largest-alias rule`, () => {
      const facts = load(ticker);
      if (!facts) return;
      for (const mode of ['Y', 'Q'] as DataMode[]) {
        const preference = { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) };
        const now = extractRows(facts, mode, preference, ticker).revenue;
        const before = extractMetric(facts, CON.revenue, mode, preference, { maxOf: REVENUE_TOTALS });
        expect(now.length).toBeGreaterThan(10);
        expect(now.map((row) => [row._periodKey, row.val])).toEqual(before.map((row) => [row._periodKey, row.val]));
        expect(now.some((row) => row._otherTags)).toBe(false);
      }
    });
  }

  test('AAPL FY2026 and MSFT FY2026 revenue', () => {
    const aapl = rows('AAPL');
    const msft = rows('MSFT');
    if (!aapl || !msft) return;
    expect(at(aapl.revenue, '2026-09-26').val).toBe(478834000000);
    expect(at(msft.revenue, '2026-06-30').val).toBe(331839000000);
  });
});

describe('revenue below net income or gross profit hides revenue-based ratios (F2)', () => {
  test('banks that tag only fee revenue: TBBK FY2025, HBAN FY2022, RF FY2021', () => {
    for (const [ticker, end] of [['TBBK', '2025-12-31'], ['HBAN', '2022-12-31'], ['RF', '2021-12-31']]) {
      const company = rows(ticker);
      if (!company) continue;
      const revenue = at(company.revenue, end).val;
      const netIncome = at(company.netIncome, end).val;
      expect(revenue).toBeLessThan(netIncome);
      expect(revenueCheck(revenue, netIncome, at(company.grossProfit, end)?.val)).toBe('belowNetIncome');
    }
  });

  test('AAPL and MSFT: no period is flagged', () => {
    for (const ticker of ['AAPL', 'MSFT']) {
      const company = rows(ticker);
      if (!company) continue;
      for (const row of company.revenue) {
        const check = revenueCheck(row.val, at(company.netIncome, row._periodKey)?.val, at(company.grossProfit, row._periodKey)?.val);
        expect(check).toBeNull();
      }
    }
  });

  test('gross profit above revenue, losses and missing values', () => {
    expect(revenueCheck(100, 10, 120)).toBe('belowGrossProfit');
    expect(revenueCheck(100, -500, 40)).toBeNull();
    expect(revenueCheck(100, undefined, undefined)).toBeNull();
    expect(revenueCheck(undefined, 500, 600)).toBeNull();
  });
});

describe('net income stays attributable to the parent (F3 waits for the cache refresh)', () => {
  test('FCX and IBKR: ProfitLoss includes large noncontrolling interests, so it is not used', () => {
    const fcx = rows('FCX');
    const ibkr = rows('IBKR');
    if (!fcx || !ibkr) return;
    expect(at(fcx.netIncome, '2025-12-31')).toMatchObject({ val: 2204000000, _concept: 'NetIncomeLossAvailableToCommonStockholdersBasic' });
    expect(at(ibkr.netIncome, '2025-12-31').val).toBe(984000000); // ProfitLoss 4,357
  });

  test('AAPL and MSFT use NetIncomeLoss', () => {
    const aapl = rows('AAPL');
    const msft = rows('MSFT');
    if (!aapl || !msft) return;
    expect(aapl.netIncome.every((row) => row._concept === 'NetIncomeLoss')).toBe(true);
    expect(msft.netIncome.every((row) => row._concept === 'NetIncomeLoss')).toBe(true);
  });
});

describe('one kind of EPS per row (F12)', () => {
  test('AAPL FY2026: diluted 8.98 and basic 9.01 in their own rows', () => {
    const aapl = rows('AAPL');
    if (!aapl) return;
    expect(at(aapl.epsDiluted, '2026-09-26').val).toBe(8.98);
    expect(at(aapl.epsBasic, '2026-09-26').val).toBe(9.01);
    expect(new Set(aapl.epsDiluted.map((row) => row._concept))).toEqual(new Set(['EarningsPerShareDiluted']));
    expect(new Set(aapl.epsBasic.map((row) => row._concept))).toEqual(new Set(['EarningsPerShareBasic']));
  });

  test('PAGS: FY2019 has only diluted EPS, the basic row stays empty there instead of mixing kinds', () => {
    const pags = rows('PAGS');
    if (!pags) return;
    expect(at(pags.epsDiluted, '2019-12-31').val).toBe(4.1475);
    expect(at(pags.epsBasic, '2019-12-31')).toBeUndefined();
    expect(at(pags.epsBasic, '2021-12-31').val).toBe(3.5303);
    for (const list of [pags.epsDiluted, pags.epsBasic]) {
      expect(new Set(list.map((row) => row._concept.includes('Diluted'))).size).toBe(1);
    }
  });
});

describe('D&A takes the widest tag first (F13)', () => {
  test('IDR FY2025 and SCHW FY2017 include amortization', () => {
    const idr = rows('IDR');
    const schw = rows('SCHW');
    if (!idr || !schw) return;
    expect(at(idr.depreciation, '2025-12-31')).toMatchObject({ val: 2338100, _concept: 'DepreciationAndAmortization' }); // Depreciation 2,110,840
    expect(at(schw.depreciation, '2017-12-31').val).toBe(269000000); // Depreciation 232
  });

  test('AAPL and MSFT D&A is unchanged', () => {
    for (const ticker of ['AAPL', 'MSFT']) {
      const facts = load(ticker);
      if (!facts) continue;
      const now = extractRows(facts, 'Y', {}, ticker).depreciation;
      const before = extractMetric(facts, ['DepreciationDepletionAndAmortization', 'Depreciation', 'DepreciationAndAmortization', 'DepreciationAmortizationAndAccretionNet'], 'Y');
      expect(now.length).toBeGreaterThan(5);
      expect(now.map((row) => row.val)).toEqual(before.map((row) => row.val));
    }
  });
});
