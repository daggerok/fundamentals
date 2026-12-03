/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The core metrics (financial review F6, F15, F17) as proc() in main.tsx hands them to the screen, on the cached SEC
// facts in data/fundamentals: AAPL and MSFT (industrial companies), JPM (a bank), AMD and IDR for the n/m rules.
// Amounts in USD millions in the comments; the rules themselves are tested in app/metrics.test.ts.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const log = console.log;
let proc: (facts: any, mode: 'Y' | 'Q' | 'I', preferUsd: boolean, ticker?: string) => any;
beforeAll(async () => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  console.log = () => {};
  proc = (await import('./main')).proc;
});
afterAll(() => {
  console.log = log;
  GlobalRegistrator.unregister();
});

const file = (ticker: string) => fileURLToPath(new URL(`../data/fundamentals/${ticker}.json`, import.meta.url));
const cached = (ticker: string) => existsSync(file(ticker));
/** one column of one company as the screen gets it: cell('roe', '2026') = { value, nm } by the column's label */
function company(ticker: string, mode: 'Y' | 'Q') {
  const pd = proc(JSON.parse(readFileSync(file(ticker), 'utf8')).facts, mode, false, ticker);
  return (key: string, label: string): { value: number | null; nm?: string } => {
    const series = pd.computedSeries[key] || pd.metricSeries[key];
    const point = series.find((d: any) => pd.getLabel(d.periodKey) === label);
    if (!point) throw new Error(`${ticker} ${mode}: no column ${label}`);
    return { value: point.value ?? null, ...(point.nm ? { nm: point.nm } : {}) };
  };
}
const value = (cell: { value: number | null }) => cell.value;

describe.skipIf(!cached('AAPL'))('AAPL (September year end)', () => {
  test('Y mode ROE and ROA on the average of the opening and closing balance, like the FY column of Q mode (F6)', () => {
    const y = company('AAPL', 'Y');
    const q = company('AAPL', 'Q');
    // 132,175 / ((73,733 + 112,093) / 2) = 142.3%, not 132,175 / 112,093 = 117.9%
    expect(value(y('roe', '2026'))).toBeCloseTo(142.26, 2);
    expect(value(q('roe', '2026 FY'))).toBeCloseTo(value(y('roe', '2026'))!, 9);
    expect(value(y('roa', '2026'))).toBeCloseTo(value(q('roa', '2026 FY'))!, 9);
    // the first year has no opening balance
    expect(y('roe', '2007')).toEqual({ value: null });
  });

  test('growth, CAGR, EBITDA, FCF margin, cash conversion, FCF minus SBC and payout of FY2026', () => {
    const y = company('AAPL', 'Y');
    expect(value(y('revenueGrowth', '2026'))).toBeCloseTo((478834 / 416161 - 1) * 100, 6);
    expect(value(y('netIncomeGrowth', '2026'))).toBeCloseTo((132175 / 112010 - 1) * 100, 6);
    // FY2023 revenue 383,285
    expect(value(y('revenueCagr3', '2026'))).toBeCloseTo(((478834 / 383285) ** (1 / 3) - 1) * 100, 6);
    expect(value(y('ebitda', '2026'))! / 1e6).toBeCloseTo(158063 + 13423, 0);
    expect(value(y('fcfMargin', '2026'))).toBeCloseTo(((145097 - 9041) / 478834) * 100, 6);
    expect(value(y('cashConversion', '2026'))).toBeCloseTo(145097 / 132175, 6);
    expect(value(y('fcfAfterSbc', '2026'))! / 1e6).toBeCloseTo(145097 - 9041 - 13789, 0);
    expect(value(y('payoutFcf', '2026'))).toBeCloseTo(((15721 + 86390) / (145097 - 9041)) * 100, 6);
  });

  test('net debt, net debt / EBITDA, working capital days and dilution of FY2026', () => {
    const y = company('AAPL', 'Y');
    // total debt 80,111 - cash 36,305 - current marketable securities 20,417 (43,806 before the refresh of P3-4)
    expect(value(y('netDebt', '2026'))! / 1e6).toBeCloseTo(23389, 0);
    expect(value(y('netDebtToEbitda', '2026'))).toBeCloseTo(23389 / 171486, 4);
    expect(value(y('dso', '2026'))).toBeCloseTo((43817 / 478834) * 365, 6);
    expect(value(y('dio', '2026'))).toBeCloseTo((14541 / 245232) * 365, 6);
    expect(value(y('dpo', '2026'))).toBeCloseTo((82252 / 245232) * 365, 6);
    // diluted weighted shares 14,720 M after 15,005 M
    expect(value(y('dilution', '2026'))).toBeCloseTo(-1.9, 1);
  });

  test('Q mode: a quarter against the same quarter, a balance against the 12 months to it (TTM)', () => {
    const q = company('AAPL', 'Q');
    // 2026 Q3 revenue 109,417 against 2025 Q3 94,036
    expect(value(q('revenueGrowth', '2026 Q3'))).toBeCloseTo(16.36, 2);
    // receivables 31,398 at 2026-06-27 over the revenue of the 4 quarters to it, 466,823
    expect(value(q('dso', '2026 Q3'))).toBeCloseTo((31398 / 466823) * 365, 4);
    // margins and flow ratios stay per quarter: (34,369 - 2,455) / 109,417
    expect(value(q('fcfMargin', '2026 Q3'))).toBeCloseTo(((34369 - 2455) / 109417) * 100, 4);
    // the TTM column: flows summed, the balance of the newest quarter
    expect(value(q('ebitda', 'TTM'))! / 1e6).toBeCloseTo(171486, 0);
    expect(value(q('netDebtToEbitda', 'TTM'))).toBeCloseTo(value(q('netDebtToEbitda', '2026 Q4'))!, 9);
    expect(q('netDebt', 'TTM')).toEqual({ value: null });
    expect(q('dilution', 'TTM')).toEqual({ value: null });
  });
});

describe.skipIf(!cached('MSFT'))('MSFT (June year end)', () => {
  test('FY2026, and the interest coverage of FY2024 (InterestExpense) and FY2025 and FY2026 (InterestExpenseNonoperating)', () => {
    const y = company('MSFT', 'Y');
    expect(value(y('revenueGrowth', '2026'))).toBeCloseTo((331839 / 281724 - 1) * 100, 6);
    expect(value(y('ebitda', '2026'))! / 1e6).toBeCloseTo(155237 + 39000, 0);
    expect(value(y('interestCoverage', '2024'))).toBeCloseTo(109433 / 2935, 2);
    expect(value(y('interestCoverage', '2025'))).toBeCloseTo(128528 / 2385, 2);
    expect(value(y('interestCoverage', '2026'))).toBeCloseTo(155237 / 3051, 2);
    // cash 20,935 and short-term investments 55,908 are more than the debt
    expect(value(y('netDebt', '2026'))! / 1e6).toBeCloseTo(-36549, 0);
    expect(value(y('dpo', '2026'))).toBeCloseTo((42416 / 106374) * 365, 6);
    // 343,479 to 442,387
    expect(value(y('roe', '2026'))).toBeCloseTo((133749 / ((343479 + 442387) / 2)) * 100, 6);
  });
});

describe.skipIf(!cached('JPM'))('JPM (a bank, F17)', () => {
  const INDUSTRIAL = ['ebitda', 'interestCoverage', 'fcfMargin', 'cashConversion', 'fcfAfterSbc', 'payoutFcf', 'netDebt', 'netDebtToEbitda', 'dso', 'dio', 'dpo'];
  test('the industrial ratios are n/m in every column of Y and Q mode, TTM included', () => {
    for (const [mode, label] of [['Y', '2025'], ['Y', '2012'], ['Q', '2026 Q3'], ['Q', 'TTM']] as const) {
      const c = company('JPM', mode);
      for (const key of INDUSTRIAL) expect(c(key, label)).toEqual({ value: null, nm: 'bank' });
    }
  });

  test('growth, CAGR, ROE on average equity and dilution stay', () => {
    const y = company('JPM', 'Y');
    expect(value(y('revenueGrowth', '2025'))).toBeCloseTo((182447 / 177556 - 1) * 100, 6);
    expect(value(y('netIncomeGrowth', '2025'))).toBeCloseTo((57048 / 58471 - 1) * 100, 6);
    expect(value(y('roe', '2025'))).toBeCloseTo((57048 / ((344758 + 362438) / 2)) * 100, 6);
    expect(value(y('dilution', '2025'))).toBeCloseTo(-3.39, 2);
    // Q mode TTM ROE as before this change: 65,979 / average equity
    expect(value(company('JPM', 'Q')('roe', 'TTM'))).toBeCloseTo(18.01, 2);
  });
});

describe('n/m and empty cells', () => {
  test.skipIf(!cached('AMD'))('AMD: a loss year has no growth or cash conversion, a negative EBITDA no leverage', () => {
    const y = company('AMD', 'Y');
    // FY2017 net income -33 after -498
    expect(y('netIncomeGrowth', '2017')).toEqual({ value: null, nm: 'negativeBase' });
    expect(y('cashConversion', '2017')).toEqual({ value: null, nm: 'negativeIncome' });
    expect(y('netDebtToEbitda', '2015')).toEqual({ value: null, nm: 'negativeEbitda' });
    // a loss turning into a profit: FY2018 net income 337 after -33
    expect(y('netIncomeGrowth', '2018')).toEqual({ value: null, nm: 'negativeBase' });
    expect(value(y('netIncomeGrowth', '2019'))).toBeCloseTo((341 / 337 - 1) * 100, 0);
  });

  test.skipIf(!cached('ABBV'))('ABBV FY2025: equity turned negative, so the average-equity ROE is n/m, not 15,367%', () => {
    expect(company('ABBV', 'Y')('roe', '2025')).toEqual({ value: null, nm: 'negativeEquity' });
  });

  test.skipIf(!cached('ABBV') || !cached('BKNG'))('Q mode: the same n/m rule on the FY columns and the quarters (ABBV 15,367%, BKNG 22,574% before)', () => {
    const abbv = company('ABBV', 'Q');
    expect(abbv('roe', '2025 FY')).toEqual({ value: null, nm: 'negativeEquity' });
    // the twelve months to 2025 Q4 average the same two year-end balances
    expect(abbv('roe', '2025 Q4')).toEqual({ value: null, nm: 'negativeEquity' });
    expect(company('BKNG', 'Q')('roe', '2023 FY')).toEqual({ value: null, nm: 'negativeEquity' });
  });

  test.skipIf(!cached('MRK'))('MRK FY2011: a share count tagged in thousands gives no dilution of 99,166,567%', () => {
    expect(company('MRK', 'Y')('dilution', '2011')).toEqual({ value: null, nm: 'shareScale' });
  });

  test.skipIf(!cached('IDR'))('IDR (a miner with a negative NoninterestIncome in a few 10-Qs) is no bank', () => {
    expect(company('IDR', 'Y')('ebitda', '2025').nm).toBeUndefined();
  });
});

describe('the second refresh (P3-4): short-term investments, interest expense aliases, insurers', () => {
  test.skipIf(!cached('AAPL'))('AAPL tags no interest expense alias after FY2023, so its coverage stays empty there', () => {
    const y = company('AAPL', 'Y');
    expect(value(y('interestCoverage', '2023'))).toBeCloseTo(114301 / 3933, 2);
    expect(y('interestCoverage', '2026')).toEqual({ value: null });
  });

  const INDUSTRIAL = ['ebitda', 'interestCoverage', 'fcfMargin', 'cashConversion', 'fcfAfterSbc', 'payoutFcf', 'netDebt', 'netDebtToEbitda', 'dso', 'dio', 'dpo'];
  for (const ticker of ['MET', 'PRU', 'UNH', 'KNSL', 'PLMR']) {
    test.skipIf(!cached(ticker))(`${ticker}: net premiums earned make an insurer, the industrial ratios are n/m in Y and Q mode, TTM included`, () => {
      for (const [mode, label] of [['Y', '2025'], ['Q', 'TTM']] as const) {
        const c = company(ticker, mode);
        for (const key of INDUSTRIAL) {
          const cell = c(key, label);
          expect(cell.nm === 'insurer' || (cell.value == null && !cell.nm)).toBe(true);
        }
        expect(c('ebitda', label).nm ?? c('dso', label).nm).toBe('insurer');
      }
    });
  }

  test.skipIf(!cached('MET') || !cached('PRU'))('MET and PRU keep ROE (avg): 12.1% and 12.6% (TTM)', () => {
    expect(value(company('MET', 'Y')('roe', '2025'))).toBeCloseTo(12.1, 1);
    expect(value(company('PRU', 'Q')('roe', 'TTM'))).toBeCloseTo(12.58, 2);
  });

  test.skipIf(!cached('CVS'))('CVS (premiums at most 34% of revenue, a pharmacy and a PBM beside its insurer) stays industrial', () => {
    const y = company('CVS', 'Y');
    expect(value(y('ebitda', '2025'))! / 1e6).toBeCloseTo(9266, 0);
    expect(value(y('dio', '2025'))).toBeCloseTo(31.76, 2);
  });
});
