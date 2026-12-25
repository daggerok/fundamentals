/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { CON, DEBT_PARTS, REVENUE_TOTALS, debtAt, depreciationAloneTags, extractExtras, extractParts, extractRows, perShareCounts } from './concepts';
import {
  type DataMode,
  detectPrimaryCurrency,
  equityRatio,
  extractMetric,
  normalizeFacts,
  revenueCheck,
} from './data-utils';

// Expected values are the cached SEC facts in data/fundamentals (values in USD unless said otherwise).

function load(ticker: string): any | null {
  const url = new URL(`../data/fundamentals/${ticker}.json`, import.meta.url);
  return existsSync(url) ? normalizeFacts(JSON.parse(readFileSync(url, 'utf8'))) : null;
}

/** The rows proc() in app/process.ts shows: preferUsd off (the default), issuer currency preferred. */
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
  test('banks that tag only fee revenue: TBBK FY2025, HBAN FY2022, RF FY2021 get net interest + noninterest income instead', () => {
    // fee revenue under the contract tag was 141.1, 1,318 and 104, below net income
    for (const [ticker, end, total] of [['TBBK', '2025-12-31', 703844000], ['HBAN', '2022-12-31', 7254000000], ['RF', '2021-12-31', 6438000000]] as const) {
      const company = rows(ticker);
      if (!company) continue;
      const revenue = at(company.revenue, end);
      expect(revenue).toMatchObject({ val: total, _concept: 'InterestIncomeExpenseNet + NoninterestIncome', _derived: true });
      expect(revenueCheck(revenue.val, at(company.netIncome, end).val, at(company.grossProfit, end)?.val)).toBeNull();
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

describe('net income stays attributable to the parent (F3)', () => {
  test('FCX and IBKR: ProfitLoss includes large noncontrolling interests, so it is not used', () => {
    const fcx = rows('FCX');
    const ibkr = rows('IBKR');
    if (!fcx || !ibkr) return;
    // ProfitLoss minus the minority interest gives the same attributable amount
    expect(at(fcx.netIncome, '2025-12-31')).toMatchObject({ val: 2204000000, _concept: 'ProfitLoss - NetIncomeLossAttributableToNoncontrollingInterest' });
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

  test('PAGS: FY2019 basic comes from the proven continuing-operations basic alias, never from diluted', () => {
    const pags = rows('PAGS');
    if (!pags) return;
    expect(at(pags.epsDiluted, '2019-12-31').val).toBe(4.1475);
    expect(at(pags.epsBasic, '2019-12-31')).toMatchObject({ val: 4.1613, _concept: 'BasicEarningsLossPerShareFromContinuingOperations' });
    expect(at(pags.epsBasic, '2021-12-31').val).toBe(3.5303);
    for (const list of [pags.epsDiluted, pags.epsBasic]) {
      expect(new Set(list.map((row) => row._concept.includes('Diluted'))).size).toBe(1);
    }
  });
});

describe('cost of revenue: a sub-line of the same filing is not the total (COST_PART_BELOW)', () => {
  test('CAT FY2024 and BE FY2025 read CostOfRevenue, not the sub-line under CostOfGoodsAndServicesSold', () => {
    const cat = rows('CAT');
    const be = rows('BE');
    if (!cat || !be) return;
    // CostOfGoodsAndServicesSold 33 and 18.0 in the same 10-Ks
    expect(at(cat.costOfRevenue, '2024-12-31')).toMatchObject({ val: 40199000000, _concept: 'CostOfRevenue' });
    expect(at(be.costOfRevenue, '2025-12-31')).toMatchObject({ val: 1436594000, _concept: 'CostOfRevenue' });
    // gross profit = revenue - cost: CAT FY2025 67,589 - 44,752
    expect(at(cat.grossProfit, '2025-12-31').val).toBe(22837000000);
  });

  test('CAT quarters follow: 2025 Q3 cost of revenue is the CostOfRevenue of the 10-Q', () => {
    const q = rows('CAT', 'Q');
    if (!q) return;
    const row = at(q.costOfRevenue, '2025-09-30');
    expect(row._concept).toBe('CostOfRevenue');
    expect(row.val).toBeGreaterThan(10000000000);
  });

  for (const ticker of ['MSFT', 'LRCX', 'ITW', 'AAPL']) {
    test(`${ticker}: every cost of revenue equals the plain concept order (aliases close or one alone)`, () => {
      const facts = load(ticker);
      if (!facts) return;
      for (const mode of ['Y', 'Q'] as DataMode[]) {
        const preference = { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) };
        const now = extractRows(facts, mode, preference, ticker).costOfRevenue;
        const before = extractMetric(facts, CON.costOfRevenue, mode, preference);
        expect(now.length).toBeGreaterThan(5);
        expect(now.map((row) => [row._periodKey, row.val])).toEqual(before.map((row) => [row._periodKey, row.val]));
      }
    });
  }
});

describe('interest expense aliases only fill a period InterestExpense leaves empty (cache refresh P3-4)', () => {
  const fact = (accn: string, filed: string, form: string, start: string, end: string, val: number) => ({ accn, filed, form, start, end, val, fy: 2024, fp: form === '10-K' ? 'FY' : 'Q2' });
  test('Y: FY2023 keeps InterestExpense 3,933, FY2024 takes InterestExpenseNonoperating', () => {
    const facts = {
      'us-gaap': {
        InterestExpense: { units: { USD: [fact('k-23', '2023-11-03', '10-K', '2022-09-25', '2023-09-30', 3933)] } },
        InterestExpenseNonoperating: {
          units: { USD: [fact('k-24', '2024-11-01', '10-K', '2022-09-25', '2023-09-30', 3900), fact('k-24', '2024-11-01', '10-K', '2023-10-01', '2024-09-28', 3600)] },
        },
      },
    };
    const rows = extractExtras(facts, 'Y', {}).interestExpense;
    expect(rows.map((row) => [row._periodKey, row.val, row._concept])).toEqual([
      ['2023-09-30', 3933, 'InterestExpense'],
      ['2024-09-28', 3600, 'InterestExpenseNonoperating'],
    ]);
  });

  test('Q: a quarter InterestExpense derives from year-to-date values is not replaced by a reported alias', () => {
    const facts = {
      'us-gaap': {
        InterestExpense: {
          units: { USD: [fact('q-1', '2024-05-01', '10-Q', '2024-01-01', '2024-03-31', 10), fact('q-2', '2024-08-01', '10-Q', '2024-01-01', '2024-06-30', 25)] },
        },
        InterestExpenseNonoperating: { units: { USD: [fact('q-2', '2024-08-01', '10-Q', '2024-04-01', '2024-06-30', 99)] } },
      },
    };
    const q2 = extractExtras(facts, 'Q', {}).interestExpense.find((row) => row._periodKey === '2024-06-30');
    expect(q2).toMatchObject({ val: 15, _concept: 'InterestExpense', _derived: true });
  });

  test('every concept the extras read is absent from the current cache rows or ranks after the existing one', () => {
    const facts = load('AAPL');
    if (!facts) return;
    const before = extractMetric(facts, ['InterestExpense'], 'Y');
    const now = extractExtras(facts, 'Y', {}).interestExpense;
    for (const row of before) expect(now.find((other) => other._periodKey === row._periodKey)?.val).toBe(row.val);
  });
});

describe('a fact that ends after its filing does not move the period of that filing (P3-4 refresh)', () => {
  test('PTC 2023 Q2, LMT 2010 Q2 and FDS 2012 Q3 keep their balance sheet columns', () => {
    const ptc = rows('PTC', 'Q');
    const lmt = rows('LMT', 'Q');
    const fds = rows('FDS', 'Q');
    if (!ptc || !lmt || !fds) return;
    // PTC's 10-Q of March 2023 (filed 2023-05-03) also tags InterestExpenseDebt for April to June 2023
    expect(at(ptc.assets, '2023-03-31')?.val).toBe(6299620000);
    expect(at(lmt.assets, '2010-06-27')?.val).toBe(36239000000);
    expect(at(fds.assets, '2012-05-31')?.val).toBe(694519000);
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

  test('AAPL D&A is unchanged', () => {
    for (const ticker of ['AAPL']) {
      const facts = load(ticker);
      if (!facts) continue;
      const now = extractRows(facts, 'Y', {}, ticker).depreciation;
      const before = extractMetric(facts, ['DepreciationDepletionAndAmortization', 'Depreciation', 'DepreciationAndAmortization', 'DepreciationAmortizationAndAccretionNet'], 'Y');
      expect(now.length).toBeGreaterThan(5);
      expect(now.map((row) => row.val)).toEqual(before.map((row) => row.val));
    }
  });
});

describe('R&D and D&A: a sub-line of the same filing is not the total (COST_PART_BELOW)', () => {
  const cases: Array<[string, DataMode, string, string, number]> = [
    ['JNJ', 'Y', 'rnd', '2025-12-28', 14665000000], // acquired in-process R&D 109
    ['MCD', 'Y', 'depreciation', '2025-12-31', 2199000000], // a part 457
    ['WFC', 'Y', 'depreciation', '2025-12-31', 1700000000], // with the accretion of securities 7,713 (NOT_DEPRECIATION)
    ['SPGI', 'Q', 'depreciation', '2025-12-31', 297000000], // the small Depreciation of the year is not dropped
    ['AMGN', 'Q', 'depreciation', '2026-06-30', 1112000000], // DepreciationAndAmortization 222 for the quarter
    ['AMGN', 'Q', 'depreciation', '2026-09-30', 1122000000], // 3,350 - 2,228, not 233
    ['ETN', 'Q', 'depreciation', '2026-09-30', 464000000], // Depreciation 140
    ['PAY', 'Q', 'depreciation', '2026-09-30', 9600000], // 0.3
    ['CPRT', 'Q', 'depreciation', '2026-01-31', 55400000], // the quarter is tagged 8.6
    ['RMBS', 'Q', 'depreciation', '2025-06-30', 10200000], // the newer 10-Q proves the 3.0 of the older one a part
    ['CNS', 'Q', 'depreciation', '2021-12-31', 900000], // its total restated from 12.0 to 4.3, so 3.2 is no part
    ['BLK', 'Y', 'depreciation', '2022-12-31', 418000000],
    ['BLK', 'Y', 'depreciation', '2023-12-31', 427000000],
    ['BLK', 'Y', 'depreciation', '2024-12-31', 529000000], // property and equipment 270
    ['LPX', 'Y', 'depreciation', '2017-12-31', 123000000], // 3.2 tagged alone in the first 10-K
    ['LPX', 'Q', 'depreciation', '2012-12-31', 18000000], // was -55.5: a year of 0 less nine months
    ['LPX', 'Y', 'depreciation', '2015-12-31', 101900000], // 0 under the tag of the quarters
    ['LPX', 'Y', 'depreciation', '2016-12-31', 112800000], // 3.2 is the amortization of intangibles
    ['KEY', 'Y', 'depreciation', '2022-12-31', 271000000], // premises and equipment 96
    ['KEY', 'Y', 'depreciation', '2023-12-31', 232000000],
    ['KEY', 'Q', 'depreciation', '2016-09-30', 77000000], // 169 with the accretion
    ['KEY', 'Q', 'depreciation', '2024-09-30', 53000000], // 424 is other direct noninterest expense
    ['MSCI', 'Y', 'depreciation', '2025-12-31', 192900000], // 23.4 under two tags + amortization 169.5
    ['CME', 'Y', 'depreciation', '2019-12-31', 473300000], // DepreciationAndAmortization 158.6 is depreciation alone
    ['EME', 'Y', 'depreciation', '2017-12-31', 88500000], // 39.9 + 48.6
    ['GE', 'Y', 'depreciation', '2025-12-31', 1220000000], // 863 + 357
    ['GE', 'Q', 'depreciation', '2018-06-30', 1942000000],
    ['SPGI', 'Q', 'depreciation', '2015-06-30', 32000000], // 43 - 22 = 21 is Depreciation 22 rounded, + 11
    ['CAT', 'Q', 'costOfRevenue', '2008-09-30', 9704000000], // the six months are tagged -18,645
    ['F', 'Q', 'depreciation', '2026-09-30', 1989000000], // stays: tagged as the full D&A
  ];
  for (const [ticker, mode, metric, periodKey, val] of cases) {
    test(`${ticker} ${metric} ${periodKey} (${mode}) is ${val / 1e6}M`, () => {
      const company = rows(ticker, mode);
      if (!company) return;
      const got = at(company[metric], periodKey)?.val;
      expect(Math.abs(got - val)).toBeLessThan(100000); // the values above are in tenths of a million
    });
  }

  test('quarters that hold only depreciation are empty: GILD, MRK 2026; WFC tags none of its own', () => {
    for (const ticker of ['GILD', 'MRK', 'WFC']) {
      const company = rows(ticker, 'Q');
      if (!company) continue;
      const quarters = company.depreciation.filter((row) => !row._periodKey.endsWith('|FY') && row.end > '2026-01-01');
      expect(quarters.map((row) => row._periodKey)).toEqual([]);
    }
  });

  test('KEY has no D&A since its filings tag another line with it; LPX has no negative quarter and no Q4 of a whole year', () => {
    const key = rows('KEY', 'Q');
    if (key) expect(key.depreciation.filter((row) => row.end > '2024-09-30').map((row) => row._periodKey)).toEqual([]);
    const lpx = rows('LPX', 'Q');
    if (lpx) {
      expect(lpx.depreciation.filter((row) => row.val <= 0).map((row) => row._periodKey)).toEqual([]);
      for (const end of ['2013-12-31', '2014-12-31']) {
        expect(at(lpx.depreciation, `${end}|FY`)?.val).toBeGreaterThan(90000000);
        expect(at(lpx.depreciation, end)).toBeUndefined(); // the 10-Qs have -1.5 and 0 under the tag of the year
      }
    }
  });

  test('depreciationAloneTags: CME and MSCI, not the full tags of F, META or IESC', () => {
    const cases: Array<[string, string[]]> = [
      ['CME', ['DepreciationAndAmortization']],
      ['MSCI', ['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization']],
      ['F', []],
      ['META', []],
      ['IESC', []],
    ];
    for (const [ticker, tags] of cases) {
      const facts = load(ticker);
      if (facts) expect(depreciationAloneTags(facts)).toEqual(tags);
    }
  });
});

/** Total debt, equity ratios and per-share counts of one company, as proc() in app/process.ts computes them. */
function balance(ticker: string, mode: DataMode = 'Y') {
  const facts = load(ticker);
  if (!facts) return null;
  const preference = { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) };
  const company = extractRows(facts, mode, preference, ticker);
  const debtParts = extractParts(facts, DEBT_PARTS, mode, preference);
  const counts = perShareCounts(company, extractParts(facts, CON.sharesOut, mode, preference));
  const currency = company.equity[0]?._currency ?? null;
  const val = (key: string, periodKey: string) => at(company[key], periodKey)?.val;
  const debt = (periodKey: string) => debtAt(debtParts, periodKey, currency, ticker);
  return {
    company,
    debt,
    debtToEquity: (periodKey: string) => {
      const total = debt(periodKey);
      return total ? equityRatio(total, val('equity', periodKey)) : { value: null };
    },
    roe: (periodKey: string) => equityRatio(val('netIncome', periodKey), val('equity', periodKey)),
    shares: (periodKey: string) => counts.get(periodKey),
    revenuePerShare: (periodKey: string) => {
      const count = counts.get(periodKey)?.count;
      const revenue = val('revenue', periodKey);
      return count && revenue != null ? revenue / count : null;
    },
  };
}

/** The total debt rule before F5, to show that companies without the two tagging problems keep their values. */
function previousTotalDebt(parts: Record<string, any[]>, periodKey: string, currency: string | null): number | null {
  const part = (concept: string) => {
    const row = parts[concept]?.find((item) => item._periodKey === periodKey);
    return typeof row?.val === 'number' && row._currency === currency ? (row.val as number) : undefined;
  };
  const borrowings = part('ShortTermBorrowings') ?? part('CommercialPaper') ?? part('ShorttermBorrowings') ?? 0;
  const noncurrent = part('LongTermDebtNoncurrent');
  const current = part('DebtCurrent');
  const currentMaturities = part('LongTermDebtCurrent');
  const total = part('LongTermDebt');
  let debt: number;
  if (noncurrent !== undefined && current !== undefined) debt = noncurrent + current;
  else if (noncurrent !== undefined && currentMaturities !== undefined) debt = noncurrent + currentMaturities + borrowings;
  else if (total !== undefined) debt = total + borrowings;
  else if (noncurrent !== undefined) debt = noncurrent + borrowings;
  else if (part('LongtermBorrowings') !== undefined) debt = part('LongtermBorrowings')! + borrowings;
  else debt = current ?? (currentMaturities ?? 0) + borrowings;
  return debt || null;
}

describe('total debt: no double count, no current part alone (F5)', () => {
  test('AMD FY2025 and ICE FY2025: ShortTermBorrowings repeats LongTermDebtCurrent', () => {
    const amd = balance('AMD');
    const ice = balance('ICE');
    if (!amd || !ice) return;
    expect(amd.debt('2025-12-27')).toBe(3222000000); // was 2,348 + 874 + 874 = 4,096
    expect(ice.debt('2025-12-31')).toBe(19644000000); // was 20,679
    expect(ice.debt('2020-12-31')).toBe(16537000000); // equals ICE's own LongTermDebt tag of that year
  });

  test('CVX FY2024 and JPM FY2025: only a current part is tagged, so there is no total and no Debt/Equity', () => {
    const cvx = balance('CVX');
    const jpm = balance('JPM');
    if (!cvx || !jpm) return;
    // CVX got its long-term part with the cache refresh, see 'values fixed by the refreshed cache'
    expect(jpm.debt('2025-12-31')).toBeNull(); // was ShortTermBorrowings 64,776 alone, Debt/Equity 0.18x
    expect(jpm.debtToEquity('2025-12-31')).toEqual({ value: null });
  });

  test('AAPL 2021 Q3: commercial paper 8,000 next to 8,039 current term debt is real debt, both count', () => {
    const aapl = balance('AAPL', 'Q');
    if (!aapl) return;
    expect(aapl.debt('2021-06-26')).toBe(121791000000);
  });

  for (const ticker of ['AAPL', 'MSFT', 'BAC', 'CAT']) {
    test(`${ticker}: every total debt equals the previous rule`, () => {
      const facts = load(ticker);
      if (!facts) return;
      for (const mode of ['Y', 'Q'] as DataMode[]) {
        const preference = { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) };
        const company = extractRows(facts, mode, preference, ticker);
        const parts = extractParts(facts, DEBT_PARTS, mode, preference);
        const currency = company.equity[0]?._currency ?? null;
        const keys = company.equity.map((row) => row._periodKey);
        expect(keys.filter((key) => debtAt(parts, key, currency) !== null).length).toBeGreaterThan(10);
        expect(keys.map((key) => debtAt(parts, key, currency))).toEqual(keys.map((key) => previousTotalDebt(parts, key, currency)));
      }
    });
  }
});

describe('negative equity makes ROE and Debt/Equity not meaningful (F11)', () => {
  test('MCD FY2025 ROE and LOW FY2025 Debt/Equity show n/m instead of -478% and -4.02x', () => {
    const mcd = balance('MCD');
    const low = balance('LOW');
    if (!mcd || !low) return;
    expect(mcd.roe('2025-12-31')).toEqual({ value: null, nm: 'negativeEquity' });
    expect(mcd.debtToEquity('2025-12-31')).toEqual({ value: null, nm: 'negativeEquity' });
    expect(low.debtToEquity('2026-01-30')).toEqual({ value: null, nm: 'negativeEquity' });
  });

  test('MSFT and CAT keep their ratios', () => {
    const msft = balance('MSFT');
    const cat = balance('CAT');
    if (!msft || !cat) return;
    expect(msft.roe('2026-06-30').value).toBeCloseTo(0.3023, 4);
    expect(cat.debtToEquity('2025-12-31').value).toBeCloseTo(1.6986, 4);
  });
});

describe('share counts that do not match net income / EPS are not used for per-share values (F4)', () => {
  test('MCD FY2021-FY2025: 716.4 shares typed for millions are read in units, Revenue/Share was 37.5 million', () => {
    const mcd = balance('MCD');
    if (!mcd) return;
    const millions = [751.8, 741.3, 732.3, 721.9, 716.4];
    millions.forEach((count, i) => expect(mcd.shares(`${2021 + i}-12-31`)?.count).toBeCloseTo(count * 1e6, 0));
    const perShare = mcd.revenuePerShare('2025-12-31');
    expect(perShare).toBeGreaterThan(30);
    expect(perShare).toBeLessThan(45);
  });

  test('HEI FY2020: one class of two is replaced by the diluted weighted count, 32.97 -> 13.02', () => {
    const hei = balance('HEI');
    if (!hei) return;
    expect(hei.shares('2020-10-31')).toEqual({ count: 137302000, concept: 'WeightedAverageNumberOfDilutedSharesOutstanding' });
    expect(hei.revenuePerShare('2020-10-31')).toBeCloseTo(13.02, 2);
  });

  test('EVER, COP, PAGS, ASM and OR: counts in thousands or 1000 times too large are read in units', () => {
    const ever = balance('EVER');
    const cop = balance('COP');
    const pags = balance('PAGS');
    if (!ever || !cop || !pags) return;
    const millions = (count: number | null | undefined) => Math.round((count ?? 0) / 1e5) / 10;
    expect(millions(ever.shares('2022-12-31')?.count)).toBe(31.6);
    expect(millions(cop.shares('2019-12-31')?.count)).toBe(1123.5);
    expect(millions(pags.shares('2021-12-31')?.count)).toBe(330.3);
    const asm = balance('ASM');
    const or = balance('OR');
    if (!asm || !or) return;
    const expected: Record<number, number> = { 2019: 70, 2020: 83.2, 2021: 100.2, 2023: 121.3, 2024: 134.6 };
    for (const [year, count] of Object.entries(expected)) expect(millions(asm.shares(`${year}-12-31`)?.count)).toBe(count);
    expect(millions(or.shares('2017-12-31')?.count)).toBe(127.9); // no EPS check, read from both neighbours
  });

  test('OPXS FY2014: 0.3 million after the reverse split of 2015 stays next to the EPS of before', () => {
    const years = rows('OPXS');
    const quarters = rows('OPXS', 'Q');
    if (!years || !quarters) return;
    expect(at(years.sharesOut, '2014-09-28').val).toBeLessThan(400000);
    for (const key of ['2014-09-28', '2014-09-28|FY']) expect(at(quarters.sharesOut, key).val).toBeLessThan(400000);
  });

  test('SIRI: FY2022 count on the old basis is not used, FY2023 tags 0, FY2024 is fine', () => {
    const siri = balance('SIRI');
    if (!siri) return;
    expect(siri.shares('2022-12-31')).toEqual({ count: null, issue: 'basis' });
    expect(siri.shares('2023-12-31')?.count).toBeNull();
    expect(siri.shares('2024-12-31')?.count).toBe(339000000);
  });

  test('WIX FY2020: EPS -3,070 is the error, the count matches its neighbours and stays', () => {
    const wix = balance('WIX');
    if (!wix) return;
    expect(wix.shares('2020-12-31')?.count).toBe(56027758);
  });

  for (const ticker of ['MSFT', 'BAC', 'CAT', 'JPM']) {
    test(`${ticker}: every per-share count is the shown Shares Outstanding`, () => {
      const company = balance(ticker);
      const quarters = balance(ticker, 'Q');
      if (!company || !quarters) return;
      for (const { company: rows, shares } of [company, quarters]) {
        expect(rows.sharesOut.length).toBeGreaterThan(10);
        for (const row of rows.sharesOut) expect(shares(row._periodKey)).toEqual({ count: row.val, concept: row._concept });
      }
    });
  }

  test('AAPL 2014 Q2: a period-end count in thousands is read in units', () => {
    const aapl = balance('AAPL', 'Q');
    if (!aapl) return;
    expect(aapl.shares('2014-03-29')).toEqual({ count: 24128860000, concept: 'CommonStockSharesOutstanding' });
    const annual = balance('AAPL');
    if (!annual) return;
    for (const row of annual.company.sharesOut) expect(annual.shares(row._periodKey)?.count).toBe(row.val);
  });
});

describe('CapEx is the paid amount: negative tags are taken as their absolute value (F14)', () => {
  test('IDR FY2017 and PAGS FY2015 tag a negative payment, D 2010 Q3 had a negative year-to-date row', () => {
    const idr = rows('IDR');
    const pags = rows('PAGS');
    const d = rows('D', 'Q');
    if (!idr || !pags || !d) return;
    expect(at(idr.capex, '2017-12-31').val).toBe(144464);
    expect(at(pags.capex, '2015-12-31').val).toBe(3219000);
    expect(at(d.capex, '2010-09-30').val).toBe(855000000); // was -4,163M: the 9-month total was tagged negative
  });

  test('AAPL and MSFT CapEx is unchanged where it was tagged before', () => {
    for (const ticker of ['AAPL', 'MSFT']) {
      const facts = load(ticker);
      if (!facts) continue;
      for (const mode of ['Y', 'Q'] as DataMode[]) {
        const now = extractRows(facts, mode, {}, ticker).capex;
        const before = extractMetric(facts, ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsForCapitalImprovements', 'PurchaseOfPropertyPlantAndEquipment', 'PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities'], mode);
        expect(before.length).toBeGreaterThan(5);
        expect(before.map((row) => at(now, row._periodKey)?.val)).toEqual(before.map((row) => row.val));
      }
    }
  });
});

describe('values fixed by the refreshed cache (P3-1)', () => {
  test('net income attributable to the parent: OXY FY2024, AVGO FY2020, FCX FY2014 (F3)', () => {
    const oxy = rows('OXY');
    const avgo = rows('AVGO');
    const fcx = rows('FCX');
    if (!oxy || !avgo || !fcx) return;
    // ProfitLoss 3,078 - minority interest 22; "available to common" 2,364 after preferred dividends
    expect(at(oxy.netIncome, '2024-12-31')).toMatchObject({ val: 3056000000, _concept: 'ProfitLoss - NetIncomeLossAttributableToNoncontrollingInterest' });
    expect(at(avgo.netIncome, '2020-11-01').val).toBe(2960000000); // was 2,663 to common
    // FCX FY2014: ProfitLoss -745 - 523; the newest 10-K tags the minority interest -523, two older ones 523
    expect(at(fcx.netIncome, '2014-12-31').val).toBe(-1268000000);
    // FCX FY2017: the sign flips the other way (278 once, -278 twice); parent >= common keeps 1,817, not 2,373
    expect(at(fcx.netIncome, '2017-12-31').val).toBe(1817000000);
  });

  test('IBKR, MC and MA keep the net income they showed before', () => {
    const ibkr = rows('IBKR');
    const mc = rows('MC');
    const ma = rows('MA');
    if (!ibkr || !mc || !ma) return;
    expect(at(ibkr.netIncome, '2025-12-31').val).toBe(984000000);
    expect(at(mc.netIncome, '2025-12-31').val).toBe(233037000);
    // MA: ProfitLoss 6,411 is the reported net income; its -73 minority interest tag is not subtracted
    expect(at(ma.netIncome, '2020-12-31')).toMatchObject({ val: 6411000000, _concept: 'ProfitLoss' });
  });

  test('bank revenue is present and above net income: JPM, WFC, GS, MS, RF FY2025 (F2)', () => {
    const expected: Array<[string, number, string]> = [
      ['JPM', 182447000000, 'Revenues'],
      ['WFC', 83699000000, 'RevenuesNetOfInterestExpense'],
      ['GS', 58283000000, 'RevenuesNetOfInterestExpense'],
      ['MS', 70645000000, 'RevenuesNetOfInterestExpense'],
      ['RF', 7526000000, 'InterestIncomeExpenseNet + NoninterestIncome'],
    ];
    for (const [ticker, total, concept] of expected) {
      const company = rows(ticker);
      if (!company) continue;
      expect(at(company.revenue, '2025-12-31')).toMatchObject({ val: total, _concept: concept });
      expect(total).toBeGreaterThan(at(company.netIncome, '2025-12-31').val);
    }
  });

  test('total debt: CVX and KO get their long-term part, a secured line alone is no total (F5)', () => {
    const cvx = balance('CVX');
    const ko = balance('KO');
    const met = balance('MET');
    const o = balance('O');
    if (!cvx || !ko || !met || !o) return;
    // CVX FY2024: LongTermDebtAndCapitalLeaseObligations 20,135 + short-term debt 4,406 = the 10-K's 24,541
    expect(cvx.debt('2024-12-31')).toBe(24541000000);
    // FY2017: 38,669 instead of 48,669, which counted the 10,000 reclassified to long-term twice
    expect(cvx.debt('2017-12-31')).toBe(38669000000);
    expect(ko.debt('2025-12-31')).toBe(45436000000); // 42,119 + 1,822 current + 1,495 commercial paper
    expect(met.debt('2025-12-31')).toBeNull(); // only SecuredDebt 352 + ShortTermBorrowings 355 are tagged
    expect(o.debt('2025-12-31')).toBe(25586508000); // notes 25,031.9 + mortgages 37.8 + commercial paper 516.8
  });

  test('D&A: AMD FY2025 Depreciation 521 + amortization of intangibles 2,300; MSFT FY2024 15,200 + 4,800 (F13)', () => {
    const amd = rows('AMD');
    const msft = rows('MSFT');
    if (!amd || !msft) return;
    expect(at(amd.depreciation, '2025-12-27')).toMatchObject({ val: 2821000000, _concept: 'Depreciation + AmortizationOfIntangibleAssets', _derived: true });
    expect(at(msft.depreciation, '2024-06-30').val).toBe(20000000000);
  });

  test('CapEx from PaymentsToAcquireProductiveAssets where nothing else is tagged: AMZN, NVDA, AAPL FY2012 (F14)', () => {
    const amzn = rows('AMZN');
    const nvda = rows('NVDA');
    const aapl = rows('AAPL');
    const txn = rows('TXN', 'Q');
    if (!amzn || !nvda || !aapl || !txn) return;
    expect(at(amzn.capex, '2025-12-31')).toMatchObject({ val: 131819000000, _concept: 'PaymentsToAcquireProductiveAssets' });
    expect(at(nvda.capex, '2026-01-25').val).toBe(6042000000);
    expect(at(aapl.capex, '2012-09-29').val).toBe(8295000000);
    // a reported fallback quarter does not replace a derived quarter of the first concept (900 was a fab purchase)
    expect(at(txn.capex, '2021-06-30')).toMatchObject({ val: 386000000, _concept: 'PaymentsToAcquirePropertyPlantAndEquipment' });
  });

  test('EPS: EarningsPerShareBasicAndDiluted fills both rows (BE FY2018) (F12)', () => {
    const be = rows('BE');
    if (!be) return;
    expect(at(be.epsDiluted, '2018-12-31')).toMatchObject({ val: -5.14, _concept: 'EarningsPerShareBasicAndDiluted' });
    expect(at(be.epsBasic, '2018-12-31').val).toBe(-5.14);
  });
});

describe('alias candidates in the cache do not move a filing (concept gaps plan, amendment 1)', () => {
  test('HL, M, STT, IDCC quarterly balance sheets keep their column', () => {
    const hl = rows('HL', 'Q');
    const m = rows('M', 'Q');
    const stt = rows('STT', 'Q');
    const idcc = rows('IDCC', 'Q');
    if (!hl || !m || !stt || !idcc) return;
    expect(at(hl.assets, '2013-06-30')?.val).toBe(2272455000);
    expect(at(hl.assets, '2013-09-30')?.val).toBe(2269012000);
    expect(at(hl.assets, '2014-06-30')?.val).toBe(2255127000);
    expect(at(m.assets, '2011-07-30')?.val).toBe(20508000000);
    expect(at(stt.assets, '2012-03-31')?.val).toBe(187956000000);
    expect(at(idcc.assets, '2012-03-31')?.val).toBe(932417000);
  });

  test('IDCC and LQDT cash: an old year end is not opened by a candidate concept', () => {
    const idcc = rows('IDCC');
    const lqdt = rows('LQDT');
    if (!idcc || !lqdt) return;
    expect(at(idcc.cash, '2010-12-31')?.val).toBe(215451000);
    expect(at(lqdt.cash, '2011-09-30')?.val).toBe(128984000);
  });

  test('IDR: the 1-for-14 split basis is not read as 1/14 x 1.25', () => {
    const idr = rows('IDR');
    if (!idr) return;
    const row = at(idr.sharesOut, '2011-12-31');
    expect(row._splitFactor).toBeCloseTo(0.0714286, 6);
    expect(row.val).toBeCloseTo(3236134.29, 1);
  });

  test('MAIN equity before 2020 does not arrive through a side door', () => {
    const main = rows('MAIN');
    if (!main) return;
    expect(at(main.equity, '2019-12-31')).toBeUndefined();
    expect(at(main.equity, '2020-12-31')?.val).toBe(1514767000);
  });
});

describe('gaps filled from aliases (concept gaps plan)', () => {
  const view = (list: any[] | undefined, key: string) => {
    const row = at(list, key);
    return row ? [row.val, row._concept] : undefined;
  };
  const AS_TAG = 'RegulatedAndUnregulatedOperatingRevenue';

  test('NEE revenue has a value in every year 2007-2025', () => {
    const nee = rows('NEE');
    if (!nee) return;
    const expected: Array<[string, number, string]> = [
      ['2007', 15263000000, 'Revenues'],
      ['2008', 16410000000, 'Revenues'],
      ['2009', 15643000000, 'Revenues'],
      ['2010', 15317000000, 'Revenues'],
      ['2011', 15341000000, 'Revenues'],
      ['2012', 14256000000, 'Revenues'],
      ['2013', 15136000000, AS_TAG],
      ['2014', 17021000000, AS_TAG],
      ['2015', 17486000000, AS_TAG],
      ['2016', 16138000000, AS_TAG],
      ['2017', 17173000000, AS_TAG],
      ['2018', 16727000000, AS_TAG],
      ['2019', 19204000000, AS_TAG],
      ['2020', 17997000000, AS_TAG],
      ['2021', 17069000000, AS_TAG],
      ['2022', 20956000000, AS_TAG],
      ['2023', 28114000000, AS_TAG],
      ['2024', 24753000000, AS_TAG],
      ['2025', 27412000000, AS_TAG],
    ];
    expect(nee.revenue.map((row) => [row._periodKey, row.val, row._concept]).sort((a, b) => String(a[0]).localeCompare(String(b[0])))).toEqual(
      expected.map(([year, val, concept]) => [`${year}-12-31`, val, concept]),
    );
  });

  test('O: RealEstateRevenueNet 2012-2015 between Revenues and the contract tag', () => {
    const o = rows('O');
    if (!o) return;
    expect(view(o.revenue, '2011-12-31')).toEqual([421059000, 'Revenues']);
    expect(view(o.revenue, '2012-12-31')).toEqual([484581000, 'RealEstateRevenueNet']);
    expect(view(o.revenue, '2013-12-31')).toEqual([780209000, 'RealEstateRevenueNet']);
    expect(view(o.revenue, '2014-12-31')).toEqual([933505000, 'RealEstateRevenueNet']);
    expect(view(o.revenue, '2015-12-31')).toEqual([1023285000, 'RealEstateRevenueNet']);
    expect(view(o.revenue, '2016-12-31')).toEqual([1103172000, 'RevenueFromContractWithCustomerExcludingAssessedTax']);
  });

  test('AEM: RevenueMineralSales 2010-2013, the newer years keep their total', () => {
    const aem = rows('AEM');
    if (!aem) return;
    expect(view(aem.revenue, '2009-12-31')).toEqual([640076000, 'Revenues']);
    expect(view(aem.revenue, '2010-12-31')).toEqual([1422521000, 'RevenueMineralSales']);
    expect(view(aem.revenue, '2011-12-31')).toEqual([1821799000, 'RevenueMineralSales']);
    expect(view(aem.revenue, '2012-12-31')).toEqual([1917714000, 'RevenueMineralSales']);
    expect(view(aem.revenue, '2013-12-31')).toEqual([1638406000, 'RevenueMineralSales']);
    expect(view(aem.revenue, '2016-12-31')).toEqual([2138232000, 'Revenue']);
    expect(at(aem.revenue, '2025-12-31')._concept).toBe('Revenue');
  });

  test('IFRS filers: RevenueFromContractsWithCustomers after the old tag', () => {
    const tte = rows('TTE');
    const fnv = rows('FNV');
    const kgc = rows('KGC');
    const au = rows('AU');
    const team = rows('TEAM');
    if (!tte || !fnv || !kgc || !au || !team) return;
    const tag = 'RevenueFromContractsWithCustomers';
    expect(view(tte.revenue, '2017-12-31')).toEqual([149099000000, 'Revenue']);
    expect(view(tte.revenue, '2018-12-31')).toEqual([209363000000, tag]);
    expect(view(tte.revenue, '2025-12-31')).toEqual([201196000000, tag]);
    expect(view(fnv.revenue, '2017-12-31')).toEqual([675000000, 'Revenue']);
    expect(view(fnv.revenue, '2018-12-31')).toEqual([653200000, tag]);
    expect(view(fnv.revenue, '2025-12-31')).toEqual([1822800000, tag]);
    expect(view(kgc.revenue, '2017-12-31')).toEqual([3303000000, tag]);
    expect(view(kgc.revenue, '2025-12-31')).toEqual([7051100000, tag]);
    expect(view(au.revenue, '2021-12-31')).toEqual([4029000000, tag]);
    expect(view(au.revenue, '2025-12-31')).toEqual([9893000000, tag]);
    expect(view(team.revenue, '2018-06-30')).toEqual([873950000, 'Revenue']);
    expect(view(team.revenue, '2019-06-30')).toEqual([1210127000, tag]);
    expect(view(team.revenue, '2020-06-30')).toEqual([1614173000, tag]);
    expect(view(team.revenue, '2021-06-30')).toEqual([2089132000, 'RevenueFromContractWithCustomerExcludingAssessedTax']);
  });

  test('MC: InvestmentBankingRevenue only for its own ticker; MAIN: total investment income', () => {
    const mc = rows('MC');
    const mcNoTicker = rows('MC', 'Y', false);
    const main = rows('MAIN');
    if (!mc || !mcNoTicker || !main) return;
    expect(view(mc.revenue, '2012-12-31')).toEqual([385871000, 'InvestmentBankingRevenue']);
    expect(view(mc.revenue, '2025-12-31')).toEqual([1516796000, 'InvestmentBankingRevenue']);
    expect(mcNoTicker.revenue).toEqual([]);
    expect(view(main.revenue, '2020-12-31')).toEqual([222614000, 'GrossInvestmentIncomeOperating']);
    expect(view(main.revenue, '2025-12-31')).toEqual([566391000, 'GrossInvestmentIncomeOperating']);
  });

  test('proven aliases of other rows: PG cash, SYY cost of revenue, GOLD net income', () => {
    const pg = rows('PG');
    const syy = rows('SYY');
    const gold = rows('GOLD');
    if (!pg || !syy || !gold) return;
    expect(view(pg.cash, '2019-06-30')).toEqual([4239000000, 'CashAndCashEquivalentsAtCarryingValue']);
    expect(view(pg.cash, '2020-06-30')).toEqual([16181000000, 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents']);
    const cogs = 'CostOfGoodsSoldExcludingDepreciationDepletionAndAmortization';
    expect(view(syy.costOfRevenue, '2011-07-02')).toEqual([31928777000, cogs]);
    expect(view(syy.costOfRevenue, '2016-07-02')).toEqual([41326447000, cogs]);
    expect(view(syy.costOfRevenue, '2017-07-01')).toEqual([44813632000, 'CostOfRevenue']);
    expect(at(gold.netIncome, '2016-06-30').val).toBe(9271000);
    expect(at(gold.netIncome, '2017-06-30').val).toBe(7064000);
    expect(at(gold.netIncome, '2018-06-30').val).toBe(-3419000);
  });

  test('unchanged on purpose: GS and RF revenue', () => {
    const gs = rows('GS');
    const rf = rows('RF');
    if (!gs || !rf) return;
    expect(view(gs.revenue, '2025-12-31')).toEqual([58283000000, 'RevenuesNetOfInterestExpense']);
    expect(gs.revenue.every((row) => row._periodKey >= '2011')).toBe(true);
    expect(view(rf.revenue, '2025-12-31')).toEqual([7526000000, 'InterestIncomeExpenseNet + NoninterestIncome']);
  });
});
