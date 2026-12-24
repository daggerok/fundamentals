/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { extractRows, withQ4Eps } from './concepts';
import { type DataMode, type ExtractedFact, deriveQ4, detectPrimaryCurrency, extractMetric, normalizeFacts, periodLabels } from './data-utils';
import { trailingQuarters, trailingSum } from './app/quarters';

// Q mode's fourth quarter and trailing twelve months (financial review F10, UI review U20). Hand-made rows test the
// rules, the cached SEC facts in data/fundamentals the evidence cases (values in USD).

const usGaap = (concept: string, rows: object[], unit = 'USD') => ({ 'us-gaap': { [concept]: { units: { [unit]: rows } } } });
const byKey = (rows: Array<{ _periodKey: string; val?: unknown }>) => Object.fromEntries(rows.map((row) => [row._periodKey, row.val]));

// AAPL fiscal 2026 revenue: the 9 months of the Q3 10-Q, the year of the 10-K
const NINE = { start: '2025-09-28', end: '2026-06-27', val: 364357, accn: 'q3-2026', form: '10-Q', fy: 2026, fp: 'Q3', filed: '2026-07-31' };
const YEAR = { start: '2025-09-28', end: '2026-09-26', val: 478834, accn: 'k-2026', form: '10-K', fy: 2026, fp: 'FY', filed: '2026-10-30' };
const Q1 = { start: '2025-09-28', end: '2025-12-27', val: 143756, accn: 'q1-2026', form: '10-Q', fy: 2026, fp: 'Q1', filed: '2026-01-30' };

describe('deriveQ4: the year minus the nine months to date', () => {
  test('AAPL fiscal 2026: 478,834 - 364,357 = 114,477 for the 13 weeks after the nine months', () => {
    const [q4] = deriveQ4([NINE, YEAR, Q1], 'USD');
    expect(q4).toMatchObject({ start: '2026-06-28', end: '2026-09-26', val: 114477, accn: 'k-2026' });
    expect(q4._derivedFrom).toEqual({
      fy: { start: '2025-09-28', end: '2026-09-26', accn: 'k-2026' },
      minus: { start: '2025-09-28', end: '2026-06-27', accn: 'q3-2026' },
    });
  });

  test('both totals as first filed: a later recast of the year or of the nine months is not mixed in', () => {
    const recastYear = { ...YEAR, val: 480000, accn: 'k-2027', fy: 2027, filed: '2027-10-29' };
    const recastNine = { ...NINE, val: 360000, accn: 'q3-2027', fy: 2027, filed: '2027-07-30' };
    expect(deriveQ4([recastNine, NINE, recastYear, YEAR], 'USD').map((row) => row.val)).toEqual([114477]);
  });

  test('no nine months with the same start, a nine months that does not end one quarter before: no Q4', () => {
    expect(deriveQ4([YEAR, Q1], 'USD')).toEqual([]);
    expect(deriveQ4([YEAR, { ...NINE, start: '2025-09-29' }], 'USD')).toEqual([]);
    // six months to date, two quarters before the year end
    expect(deriveQ4([YEAR, { ...NINE, end: '2026-03-28', val: 255000 }], 'USD')).toEqual([]);
  });

  test('per-share values and share counts are not additive: no Q4 by difference', () => {
    expect(deriveQ4([{ ...YEAR, val: 8.98 }, { ...NINE, val: 6.87 }], 'USD/shares')).toEqual([]);
    expect(deriveQ4([YEAR, NINE], 'shares')).toEqual([]);
  });
});

describe('the Q4 column in Q mode', () => {
  test('a derived Q4 is a quarter column labelled Q4, next to the fiscal year', () => {
    const rows = extractMetric(usGaap('Revenues', [NINE, YEAR, Q1]), ['Revenues'], 'Q');
    expect(byKey(rows)).toEqual({ '2025-12-27': 143756, '2026-09-26': 114477, '2026-09-26|FY': 478834 });
    const q4 = rows.find((row) => row._periodKey === '2026-09-26')!;
    expect(q4._derived).toBe(true);
    expect(periodLabels(rows, 'Q').get('2026-09-26')).toBe('2026 Q4');
  });

  test('a whole year in a newer 10-Q does not replace the year of the 10-K (FIX 2025)', () => {
    const wrongYear = { ...YEAR, val: 143756, accn: 'q1-2027', form: '10-Q', fy: 2027, fp: 'Q1', filed: '2027-01-29' };
    const rows = extractMetric(usGaap('Revenues', [NINE, YEAR, Q1, wrongYear]), ['Revenues'], 'Q');
    expect(byKey(rows)).toEqual({ '2025-12-27': 143756, '2026-09-26': 114477, '2026-09-26|FY': 478834 });
  });

  test('a year only 10-Qs tag still gives its Q4 (CAT provision for credit losses 2012)', () => {
    const yearInTenQ = { ...YEAR, accn: 'q1-2027', form: '10-Q', fy: 2027, fp: 'Q1', filed: '2027-01-29' };
    const rows = extractMetric(usGaap('Revenues', [NINE, Q1, yearInTenQ]), ['Revenues'], 'Q');
    expect(rows.find((row) => row._periodKey === '2026-09-26')?.val).toBe(114477);
  });

  test('a Q4 the 10-K reports itself (its quarterly data) beats the difference', () => {
    const reported = { start: '2026-06-28', end: '2026-09-26', val: 114500, accn: 'k-2026', form: '10-K', fy: 2026, fp: 'FY', filed: '2026-10-30' };
    const rows = extractMetric(usGaap('Revenues', [NINE, YEAR, Q1, reported]), ['Revenues'], 'Q');
    expect(rows.find((row) => row._periodKey === '2026-09-26')).toMatchObject({ val: 114500, _derived: false });
  });

  test('the Q4 reads the concept of the other quarters: derived NetIncomeLoss before a reported ProfitLoss', () => {
    const facts = {
      'us-gaap': {
        NetIncomeLoss: { units: { USD: [NINE, YEAR, Q1] } },
        ProfitLoss: { units: { USD: [{ start: '2026-06-28', end: '2026-09-26', val: 120000, accn: 'k-2026', form: '10-K', fp: 'FY', filed: '2026-10-30' }] } },
      },
    };
    expect(extractMetric(facts, ['NetIncomeLoss', 'ProfitLoss'], 'Q').find((row) => row._periodKey === '2026-09-26')).toMatchObject({
      val: 114477,
      _concept: 'NetIncomeLoss',
    });
  });

  test('the balance sheet at the year end is the Q4 balance, for a company that files 10-Qs only', () => {
    const assets = { end: '2026-09-26', val: 360000, accn: 'k-2026', form: '10-K', fy: 2026, fp: 'FY', filed: '2026-10-30' };
    const tenQ = { 'us-gaap': { ...usGaap('Assets', [assets])['us-gaap'], Revenues: { units: { USD: [NINE, YEAR] } } } };
    expect(byKey(extractMetric(tenQ, ['Assets'], 'Q'))).toEqual({ '2026-09-26': 360000, '2026-09-26|FY': 360000 });
    // a 20-F filer has no quarters, so no Q4 column either
    const foreign = { ...assets, form: '20-F' };
    const twentyF = { 'us-gaap': { ...usGaap('Assets', [foreign])['us-gaap'], Revenues: { units: { USD: [{ ...YEAR, form: '20-F' }] } } } };
    expect(byKey(extractMetric(twentyF, ['Assets'], 'Q'))).toEqual({ '2026-09-26|FY': 360000 });
  });

  test('Y mode has no Q4 at all', () => {
    expect(byKey(extractMetric(usGaap('Revenues', [NINE, YEAR, Q1]), ['Revenues'], 'Y'))).toEqual({ '2026-09-26': 478834 });
  });
});

describe('withQ4Eps: Q4 EPS only as Q4 net income over Q4 weighted shares', () => {
  const row = (key: string, val: number, extra: object = {}): ExtractedFact =>
    ({ _periodKey: key, _periodLabel: key, _fiscal: null, _derived: false, _taxonomy: 'us-gaap', _concept: 'NetIncomeLoss', _secUnit: 'USD', _currency: 'USD', end: key.split('|')[0], val, ...extra }) as ExtractedFact;
  const netIncome = [row('2026-09-26', 30711e6, { start: '2026-06-28', _derived: true }), row('2026-09-26|FY', 132175e6, { start: '2025-09-28' })];

  test('with a Q4 weighted share count of the 10-K: net income divided by it, marked derived', () => {
    const shares = [row('2026-09-26', 14.7e9, { start: '2026-06-28', _concept: 'WeightedAverageNumberOfDilutedSharesOutstanding', _secUnit: 'shares', _currency: null })];
    const [eps] = withQ4Eps([], netIncome, shares);
    expect(eps).toMatchObject({ _periodKey: '2026-09-26', _derived: true, _secUnit: 'USD/shares' });
    expect(eps!.val).toBeCloseTo(30711 / 14700, 6);
    expect(Object.keys(eps!._derivedFrom!)).toEqual(['netIncome', 'shares']);
  });

  test('without one the cell stays empty (never the year EPS minus the nine-month EPS); a reported Q4 EPS stays', () => {
    expect(withQ4Eps([], netIncome, [])).toEqual([]);
    // a share count of the whole year is not a Q4 count
    const yearCount = [row('2026-09-26', 14.9e9, { start: '2025-09-28', _secUnit: 'shares' })];
    expect(withQ4Eps([], netIncome, yearCount)).toEqual([]);
    const reported = [row('2026-09-26', 2.09, { start: '2026-06-28', _secUnit: 'USD/shares' })];
    const shares = [row('2026-09-26', 14.7e9, { start: '2026-06-28', _secUnit: 'shares' })];
    expect(withQ4Eps(reported, netIncome, shares).map((eps) => eps.val)).toEqual([2.09]);
  });
});

// ---- evidence on the cache ----

function load(ticker: string): any | null {
  const url = new URL(`../data/fundamentals/${ticker}.json`, import.meta.url);
  return existsSync(url) ? normalizeFacts(JSON.parse(readFileSync(url, 'utf8'))) : null;
}

/** The rows and labels proc() in app/process.ts shows, plus the TTM of a flow at a quarter column. */
function table(ticker: string, mode: DataMode = 'Q') {
  const facts = load(ticker);
  if (!facts) return null;
  const rows = extractRows(facts, mode, { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) }, ticker);
  const labels = periodLabels(Object.values(rows).flat(), mode);
  const at = (metric: string, periodKey: string) => rows[metric]?.find((row) => row._periodKey === periodKey);
  const quarters = [...labels.keys()].filter((key) => !key.includes('|')).sort();
  const ttm = (metric: string, periodKey: string) => {
    const four = trailingQuarters(quarters, periodKey);
    return four ? trailingSum(four.map((key) => at(metric, key)?.val)) : null;
  };
  return { rows, labels, at, ttm };
}

describe('cache: AAPL (September year end)', () => {
  test('fiscal 2026 Q4 = the year minus the nine months: revenue 114,477, net income 30,711, operating CF 28,101', () => {
    const q = table('AAPL');
    if (!q) return;
    expect(q.labels.get('2026-09-26')).toBe('2026 Q4');
    expect(q.at('revenue', '2026-09-26')).toMatchObject({ val: 114477e6, _derived: true });
    expect(q.at('netIncome', '2026-09-26')?.val).toBe(30711e6);
    expect(q.at('ocf', '2026-09-26')?.val).toBe(28101e6);
    expect(q.at('revenue', '2026-09-26')?._derivedFrom?.fy).toBeTruthy();
    // the year end balance sheet is the Q4 balance
    expect(q.at('equity', '2026-09-26')?.val).toBe(q.at('equity', '2026-09-26|FY')?.val);
    // no Q4 weighted share count in the 10-K: the Q4 EPS stays empty
    expect(q.at('epsDiluted', '2026-09-26')).toBeUndefined();
  });

  test('TTM revenue at 2026-06-27 = 102,466 + 143,756 + 111,184 + 109,417 = 466,823', () => {
    const q = table('AAPL');
    if (!q) return;
    expect(q.ttm('revenue', '2026-06-27')).toBe(466823e6);
  });

  test('a Q4 the old 10-Ks report in their quarterly data is shown as reported (2016 Q4 revenue 46,852)', () => {
    const q = table('AAPL');
    if (!q) return;
    expect(q.at('revenue', '2016-09-24')).toMatchObject({ val: 46852e6, _derived: false });
  });
});

describe('cache: MSFT (June year end)', () => {
  test('fiscal 2026 Q4 ends 2026-06-30 and the TTM at 2026-09-30 sums fiscal 2026 Q2 to fiscal 2027 Q1', () => {
    const q = table('MSFT');
    if (!q) return;
    expect(q.labels.get('2026-06-30')).toBe('2026 Q4');
    expect(q.labels.get('2026-09-30')).toBe('2027 Q1');
    expect(q.at('revenue', '2026-06-30')).toMatchObject({ val: 90007e6, _derived: true });
    expect(q.ttm('revenue', '2026-09-30')).toBe(346445e6);
  });
});

describe('cache: JPM (bank, December year end)', () => {
  test('2025 Q4 net income 13,025 and the TTM at 2026-09-30 = 65,979 (57,048 + 52,954 - 44,023)', () => {
    const q = table('JPM');
    if (!q) return;
    expect(q.at('netIncome', '2025-12-31')).toMatchObject({ val: 13025e6, _derived: true });
    expect(q.ttm('netIncome', '2026-09-30')).toBe(65979e6);
  });
});

describe('cache: Q4 columns that held one metric or a wrong number before', () => {
  test('COST fiscal 2025 Q4 (16 weeks to 2025-08-31) has revenue, net income, cash flow and balances, not one row', () => {
    const q = table('COST');
    if (!q) return;
    expect(q.labels.get('2025-08-31')).toBe('2025 Q4');
    expect(q.at('revenue', '2025-08-31')?.val).toBe(86156e6);
    expect(q.at('netIncome', '2025-08-31')?.val).toBe(2610e6);
    expect(q.at('ocf', '2025-08-31')?.val).toBe(3867e6);
    expect(q.at('equity', '2025-08-31')?.val).toBe(29164e6);
  });

  test('KR fiscal 2025 Q4 (to 2026-01-31): revenue 34,725 and the NetIncomeLoss of its other quarters', () => {
    const q = table('KR');
    if (!q) return;
    expect(q.labels.get('2026-01-31')).toBe('2025 Q4');
    expect(q.at('revenue', '2026-01-31')?.val).toBe(34725e6);
    expect(q.at('netIncome', '2026-01-31')).toMatchObject({ val: 861e6, _concept: 'NetIncomeLoss' });
  });

  test('FIX 2025 Q4 cost of revenue 1,971.4, not the -3,506.5 a year-to-date difference gave', () => {
    const q = table('FIX');
    if (!q) return;
    expect(q.at('costOfRevenue', '2025-12-31')?.val).toBe(1971352000);
    expect(q.at('grossProfit', '2025-12-31')?.val).toBe(674715000);
  });

  test('FIX 2025 Q4 revenue 2,646.1 and TTM 12,543.4 at 2026-09-30, not -4,624.3 and 5,273.0', () => {
    const q = table('FIX');
    if (!q) return;
    expect(q.at('revenue', '2025-12-31')?.val).toBe(2646067000);
    expect(q.ttm('revenue', '2026-09-30')).toBe(12543357000);
  });

  test('CAT 2012 to 2014 Q4 provision for credit losses 69, 6, 31: only its 10-Qs tag the year', () => {
    const facts = load('CAT');
    if (!facts) return;
    const provision = byKey(extractMetric(facts, ['ProvisionForLoanLeaseAndOtherLosses'], 'Q'));
    expect(['2012-12-31', '2013-12-31', '2014-12-31'].map((key) => provision[key])).toEqual([69e6, 6e6, 31e6]);
  });

  test('CHTR 2017 Q4 is the quarter its 10-K reports: revenue 10,602', () => {
    const q = table('CHTR');
    if (!q) return;
    expect(q.at('revenue', '2017-12-31')).toMatchObject({ val: 10602e6, _derived: false });
  });

  test('RMBS: the 2015 Q4 diluted EPS its 10-K reports (0.11) beats the derived one', () => {
    const facts = load('RMBS');
    const q = table('RMBS');
    if (!facts || !q) return;
    const shares = extractMetric(facts, ['WeightedAverageNumberOfDilutedSharesOutstanding'], 'Q').find((row) => row._periodKey === '2015-12-31');
    const eps = q.at('epsDiluted', '2015-12-31');
    expect(eps).toMatchObject({ _derived: false, _concept: 'EarningsPerShareDilutedUndistributed' });
    expect(eps!.val).toBeCloseTo(0.11, 2);
    expect(Math.abs(eps!.val - q.at('netIncome', '2015-12-31')!.val / shares!.val)).toBeLessThan(0.005);
  });
});

describe('deriveQ4: a business sold in Q4 (nineMonthsOf)', () => {
  const row = (form: string, filed: string, start: string, end: string, val: number) => ({ form, filed, accn: `${form}-${filed}`, start, end, val });
  // the year before, as first filed and as the 10-K of the year restates it without the sold business
  const prior = [row('10-Q', '2024-11-01', '2024-01-01', '2024-09-30', 750), row('10-K', '2025-02-20', '2024-01-01', '2024-12-31', 1000), row('10-K', '2026-02-20', '2024-01-01', '2024-12-31', 800)];
  const original = [row('10-Q', '2025-11-01', '2025-01-01', '2025-09-30', 780), row('10-K', '2026-02-20', '2025-01-01', '2025-12-31', 850)];
  const recast = row('10-Q', '2026-11-01', '2025-01-01', '2025-09-30', 630);
  const q4 = (rows: object[]) => deriveQ4(rows, 'USD').find((item) => item.end === '2025-12-31')?.val;

  test('the nine months of the next 10-Q are used: 850 - 630, not 850 - 780', () => {
    expect(q4([...prior, ...original, recast])).toBe(220);
  });

  test('without a restated year before the first filed totals stay', () => {
    expect(q4([...prior.slice(0, 2), ...original, recast])).toBe(70);
    expect(q4([...prior.slice(0, 2), ...original])).toBe(70);
  });

  // the first quarter and the first half of 2025, as first filed and in the 10-Qs of 2026
  const quarter = (filed: string, val: number) => row('10-Q', filed, '2025-01-01', '2025-03-31', val);
  const half = (filed: string, val: number) => row('10-Q', filed, '2025-01-01', '2025-06-30', val);
  const parts = [quarter('2025-05-01', 260), half('2025-08-01', 520)];

  test('before the nine months of the next 10-Q there is no Q4', () => {
    expect(q4([...prior, ...original])).toBeUndefined();
    expect(q4([...prior, ...original, ...parts])).toBeUndefined();
  });

  test('unless the next 10-Q repeats the first quarter as first filed; the first half decides once it is there', () => {
    expect(q4([...prior, ...original, ...parts, quarter('2026-05-01', 260)])).toBe(70);
    expect(q4([...prior, ...original, ...parts, quarter('2026-05-01', 210)])).toBeUndefined();
    expect(q4([...prior, ...original, ...parts, quarter('2026-05-01', 260), half('2026-08-01', 420)])).toBeUndefined();
    expect(q4([...prior, ...original, ...parts, quarter('2026-05-01', 210), half('2026-08-01', 520)])).toBe(70);
  });

  test('the original 10-Q restates the year before by the same share: it already is without the business', () => {
    expect(q4([...prior, row('10-Q', '2025-11-01', '2024-01-01', '2024-09-30', 600), ...original, recast])).toBe(70);
  });

  test('or the original 10-Q already restates the year before by about the same share: 18% next to 20%', () => {
    expect(q4([...prior, row('10-Q', '2025-11-01', '2024-01-01', '2024-09-30', 615), ...original])).toBe(70);
    expect(q4([...prior, row('10-Q', '2025-11-01', '2024-01-01', '2024-09-30', 690), ...original])).toBeUndefined();
  });

  test('another tag does not fill the Q4 that is not shown', () => {
    const other = [...prior.slice(0, 2), ...original].map((item) => ({ ...item, val: item.val * 2 }));
    const facts = { 'us-gaap': { NetIncomeLoss: { units: { USD: [...prior, ...original] } }, ProfitLoss: { units: { USD: other } } } };
    const read = (concepts: string[]) => byKey(extractMetric(facts, concepts, 'Q'))['2025-12-31'];
    expect(read(['ProfitLoss'])).toBe(140);
    expect(read(['NetIncomeLoss', 'ProfitLoss'])).toBeUndefined();
  });

  test('a year restated again by a later 10-K, or a scale error, is not used', () => {
    expect(q4([...prior, ...original, recast, row('10-K', '2027-02-20', '2025-01-01', '2025-12-31', 700)])).toBe(70);
    expect(q4([...prior, ...original, { ...recast, val: 0.63 }])).toBe(70);
  });
});

describe('cache: Q4 of one set of businesses and one tag', () => {
  const cases: Array<[string, string, string, number | undefined]> = [
    ['OXY', 'revenue', '2025-12-31', 5112], // 21,593 - 16,481 without OxyChem, not 1,752
    ['GE', 'revenue', '2023-12-31', 9456], // the next 10-K restates the year again: its nine months are of another set
    ['HL', 'revenue', '2025-12-31', 448], // restated only in 2026, after the 10-K
    ['SPGI', 'revenue', '2025-12-31', 3916],
    ['GOLD', 'revenue', '2025-06-30', 2512], // Revenues, not the contract tag (141)
    ['PM', 'revenue', '2021-12-31', 8104], // 31,405 - 23,301 net of excise taxes
    ['PM', 'revenue', '2022-12-31', 8152], // 31,762 - 23,610
    ['KEY', 'depreciation', '2024-12-31', undefined], // was 5 of a third tag next to quarters of 430
    ['KEY', 'depreciation', '2025-12-31', undefined],
    ['F', 'netIncome', '2022-12-31', 1289], // only ProfitLoss has both totals
  ];
  for (const [ticker, metric, key, millions] of cases) {
    test(`${ticker} ${metric} ${key}: ${millions ?? 'empty'}`, () => {
      const q = table(ticker);
      if (!q) return;
      const val = q.at(metric, key)?.val;
      expect(val === undefined ? undefined : Math.round(val / 1e6)).toBe(millions);
    });
  }
});

describe('cache: OXY before each 10-Q of 2026', () => {
  /** The company facts as they were on `date`: only what was filed by then. */
  const asOf = (facts: any, date: string) =>
    JSON.parse(JSON.stringify(facts), (_, value) => (Array.isArray(value) ? value.filter((row) => !row?.filed || row.filed <= date) : value));

  for (const [date, millions] of [['2026-03-31', undefined], ['2026-06-30', undefined], ['2026-09-30', undefined], ['2026-12-24', 5112]] as const) {
    test(`revenue Q4 2025 on ${date}: ${millions ?? 'empty'}`, () => {
      const path = `${import.meta.dir}/../data/fundamentals/OXY.json`;
      if (!existsSync(path)) return;
      const facts = asOf(JSON.parse(readFileSync(path, 'utf8')).facts, date);
      const rows = extractRows(facts, 'Q', { preferUsd: true }, 'OXY');
      const val = rows.revenue!.find((row) => row._periodKey === '2025-12-31')?.val;
      expect(val === undefined ? undefined : Math.round(Number(val) / 1e6)).toBe(millions);
      // the year itself stays
      expect(rows.revenue!.some((row) => row._periodKey === '2025-12-31|FY')).toBe(true);
    });
  }
});

describe('cache: Y mode is untouched', () => {
  test('no Q4 and no derived year minus nine months in Y mode (AAPL, MSFT, JPM)', () => {
    for (const ticker of ['AAPL', 'MSFT', 'JPM']) {
      const y = table(ticker, 'Y');
      if (!y) continue;
      const all = Object.values(y.rows).flat();
      expect(all.some((row) => row._derivedFrom?.fy || row._derivedFrom?.netIncome)).toBe(false);
      expect([...y.labels.values()].some((label) => label.includes('Q'))).toBe(false);
    }
  });
});
