/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { CON, DEBT_PARTS, REVENUE_TOTALS, debtAt, extractParts, extractRows, perShareCounts } from './concepts';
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

describe('net income stays attributable to the parent (F3)', () => {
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

/** Total debt, equity ratios and per-share counts of one company, as proc() in main.tsx computes them. */
function balance(ticker: string, mode: DataMode = 'Y') {
  const facts = load(ticker);
  if (!facts) return null;
  const preference = { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) };
  const company = extractRows(facts, mode, preference, ticker);
  const debtParts = extractParts(facts, DEBT_PARTS, mode, preference);
  const counts = perShareCounts(company, extractParts(facts, CON.sharesOut, mode, preference));
  const currency = company.equity[0]?._currency ?? null;
  const val = (key: string, periodKey: string) => at(company[key], periodKey)?.val;
  const debt = (periodKey: string) => debtAt(debtParts, periodKey, currency);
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
    expect(cvx.debt('2024-12-31')).toBeNull(); // was DebtCurrent 12,656 alone, Debt/Equity 0.08x
    expect(jpm.debt('2025-12-31')).toBeNull(); // was ShortTermBorrowings 64,776 alone, Debt/Equity 0.18x
    expect(cvx.debtToEquity('2024-12-31')).toEqual({ value: null });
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
  test('MCD FY2021-FY2025: 716.4 shares typed for millions, Revenue/Share was 37.5 million', () => {
    const mcd = balance('MCD');
    if (!mcd) return;
    for (const year of [2021, 2022, 2023, 2024, 2025]) {
      expect(mcd.shares(`${year}-12-31`)).toEqual({ count: null, issue: 'scale' });
    }
    expect(mcd.revenuePerShare('2025-12-31')).toBeNull();
  });

  test('HEI FY2020: one class of two is replaced by the diluted weighted count, 32.97 -> 13.02', () => {
    const hei = balance('HEI');
    if (!hei) return;
    expect(hei.shares('2020-10-31')).toEqual({ count: 137302000, concept: 'WeightedAverageNumberOfDilutedSharesOutstanding' });
    expect(hei.revenuePerShare('2020-10-31')).toBeCloseTo(13.02, 2);
  });

  test('EVER, COP and PAGS: counts in thousands or 1000 times too large are not used', () => {
    const ever = balance('EVER');
    const cop = balance('COP');
    const pags = balance('PAGS');
    if (!ever || !cop || !pags) return;
    expect(ever.shares('2022-12-31')).toEqual({ count: null, issue: 'scale' });
    expect(cop.shares('2019-12-31')).toEqual({ count: null, issue: 'scale' });
    expect(pags.shares('2021-12-31')).toEqual({ count: null, issue: 'scale' });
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

  test('AAPL 2014 Q2: a period-end count in thousands is replaced by the diluted weighted count', () => {
    const aapl = balance('AAPL', 'Q');
    if (!aapl) return;
    expect(aapl.shares('2014-03-29')).toEqual({ count: 24626796000, concept: 'WeightedAverageNumberOfDilutedSharesOutstanding' });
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

  test('AAPL and MSFT CapEx is unchanged', () => {
    for (const ticker of ['AAPL', 'MSFT']) {
      const facts = load(ticker);
      if (!facts) continue;
      for (const mode of ['Y', 'Q'] as DataMode[]) {
        const now = extractRows(facts, mode, {}, ticker).capex;
        const before = extractMetric(facts, ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsForCapitalImprovements', 'PurchaseOfPropertyPlantAndEquipment', 'PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities'], mode);
        expect(now.length).toBeGreaterThan(5);
        expect(now.map((row) => row.val)).toEqual(before.map((row) => row.val));
      }
    }
  });
});
