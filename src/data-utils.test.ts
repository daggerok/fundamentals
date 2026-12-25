import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import {
  detectPrimaryCurrency,
  equityRatio,
  type ExtractedFact,
  extractMetric,
  hasUsableFacts,
  inspectReporting,
  impliedShares,
  normalizeFacts,
  perShareCount,
  periodLabels,
  staticDataUrl,
  totalDebt,
  withAmortization,
  withBankRevenue,
  withGrossProfitFallback,
  withoutDepreciationOnly,
  withParentNetIncome,
  withShareScale,
  withSignConsensus,
} from './data-utils';

function loadFixture(name: string): any | null {
  const url = new URL(`../data/fundamentals/${name}.json`, import.meta.url);
  if (!existsSync(url)) return null;
  return JSON.parse(readFileSync(url, 'utf8'));
}

describe('companyfacts normalization', () => {
  test('uses facts from a raw SEC response without requiring a symbol field', () => {
    const facts = { 'ifrs-full': { Revenue: { units: {} } } };
    const raw = {
      cik: 1046179,
      entityName: 'Taiwan Semiconductor Manufacturing Company Limited',
      facts,
    };

    expect('symbol' in raw).toBe(false);
    expect(normalizeFacts(raw)).toBe(facts);
  });
});

describe('static data URLs', () => {
  test('stay under the GitHub Pages project path', () => {
    expect(
      staticDataUrl('company_tickers.json', 'https://daggerok.github.io/fundamentals/'),
    ).toBe('https://daggerok.github.io/fundamentals/data/fundamentals/company_tickers.json');
    expect(staticDataUrl('TSM.json', 'https://daggerok.github.io/fundamentals/index.html')).toBe(
      'https://daggerok.github.io/fundamentals/data/fundamentals/TSM.json',
    );
  });

  test('still resolves from the root in local development', () => {
    expect(staticDataUrl('AAPL.json', 'http://localhost:1234/')).toBe(
      'http://localhost:1234/data/fundamentals/AAPL.json',
    );
  });
});

describe('metric extraction', () => {
  test('extracts IFRS 20-F USD facts by actual period instead of the filing fy', () => {
    const facts = {
      'ifrs-full': {
        Revenue: {
          units: {
            TWD: [
              {
                start: '2024-01-01',
                end: '2024-12-31',
                val: 2_894_307_700_000,
                fy: 2024,
                fp: 'FY',
                form: '20-F',
                filed: '2025-04-17',
                frame: 'CY2024',
              },
            ],
            USD: [
              // Comparative rows in one 20-F all carry the filing's fy=2024.
              {
                start: '2022-01-01',
                end: '2022-12-31',
                val: 73_670_400_000,
                fy: 2024,
                fp: 'FY',
                form: '20-F',
                filed: '2025-04-17',
                frame: 'CY2022',
              },
              {
                start: '2023-01-01',
                end: '2023-12-31',
                val: 70_598_800_000,
                fy: 2024,
                fp: 'FY',
                form: '20-F',
                filed: '2025-04-17',
              },
              {
                start: '2024-01-01',
                end: '2024-12-31',
                val: 88_268_000_000,
                fy: 2024,
                fp: 'FY',
                form: '20-F',
                filed: '2025-04-17',
                frame: 'CY2024',
              },
              // An older duplicate for 2023 must not win.
              {
                start: '2023-01-01',
                end: '2023-12-31',
                val: 1,
                fy: 2023,
                fp: 'FY',
                form: '20-F',
                filed: '2024-04-18',
                frame: 'CY2023',
              },
            ],
          },
        },
      },
    };

    const rows = extractMetric(facts, ['Revenue'], 'Y');
    expect(Object.fromEntries(rows.map((row) => [row._periodKey, row.val]))).toEqual({
      '2022-12-31': 73_670_400_000,
      '2023-12-31': 70_598_800_000,
      '2024-12-31': 88_268_000_000,
    });
    expect(Object.fromEntries(periodLabels(rows, 'Y'))).toEqual({
      '2022-12-31': '2022',
      '2023-12-31': '2023',
      '2024-12-31': '2024',
    });
  });

  test('extracts usable annual metrics from the repository TSM cache', () => {
    const doc = loadFixture('TSM');
    if (!doc) return;
    const facts = normalizeFacts(doc);

    const primaryCurrency = detectPrimaryCurrency(facts, 'Y');
    const revenue = extractMetric(facts, ['Revenue'], 'Y', {
      preferUsd: true,
      preferredCurrency: primaryCurrency,
    });
    const localRevenue = extractMetric(facts, ['Revenue'], 'Y', {
      preferUsd: false,
      preferredCurrency: primaryCurrency,
    });
    const assets = extractMetric(facts, ['Assets'], 'Y');
    const netIncome = extractMetric(facts, ['ProfitLoss'], 'Y');
    const eps = extractMetric(facts, ['BasicEarningsLossPerShare'], 'Y');
    const interimRevenue = extractMetric(facts, ['Revenue'], 'I');

    expect(primaryCurrency).toBe('TWD');
    expect(revenue.length).toBeGreaterThanOrEqual(5);
    expect(localRevenue.length).toBeGreaterThanOrEqual(5);
    expect(revenue[0]._currency).toBe('USD');
    expect(localRevenue[0]._currency).toBe('TWD');
    expect(assets.length).toBeGreaterThanOrEqual(5);
    expect(netIncome.length).toBeGreaterThanOrEqual(5);
    expect(eps.length).toBeGreaterThanOrEqual(5);
    expect(interimRevenue.length).toBeGreaterThanOrEqual(1);
    expect(interimRevenue.every((row) => row.form === '6-K')).toBe(true);
    expect(revenue.find((row) => row._periodKey === '2024-12-31')?.val).toBe(88_268_000_000);
    expect(localRevenue.find((row) => row._periodKey === '2024-12-31')?.val).toBe(
      2_894_307_700_000,
    );
  });

  test('detects USD as the primary currency for a US issuer', () => {
    const doc = loadFixture('AAPL');
    if (!doc) return;
    expect(detectPrimaryCurrency(normalizeFacts(doc), 'Y')).toBe('USD');
  });

  test('keeps ASML revenue in EUR because response-wide USD belongs to other facts', () => {
    const doc = loadFixture('ASML');
    if (!doc) return;
    // Static files keep only the dashboard concepts (plan 04-4.2), which drops ASML's own USD facts.
    // One USD fact outside those concepts keeps the "USD elsewhere in the response" case for both shapes.
    const otherUsdFact = { end: '2024-12-31', val: 1, fy: 2024, fp: 'FY', form: '20-F', filed: '2025-02-12' };
    const facts = { ...normalizeFacts(doc), 'test-extra': { OtherUsdFact: { units: { USD: [otherUsdFact] } } } };
    const primaryCurrency = detectPrimaryCurrency(facts, 'Y');
    const revenue = extractMetric(
      facts,
      [
        'RevenueFromContractWithCustomerExcludingAssessedTax',
        'SalesRevenueNet',
        'SalesRevenueGoodsNet',
      ],
      'Y',
      { preferUsd: true, preferredCurrency: primaryCurrency },
    );
    const reporting = inspectReporting(facts, revenue);

    expect(primaryCurrency).toBe('EUR');
    expect(reporting.availableCurrencies).toContain('USD');
    expect(reporting.availableCurrencies).not.toContain('non-USD');
    expect(revenue.length).toBeGreaterThan(0);
    expect(revenue.every((row) => row._currency === 'EUR')).toBe(true);
    expect(reporting.usedCurrencies).toEqual(['EUR']);
  });

  test('keeps local currency when USD is unavailable', () => {
    const localCurrencyOnly = {
      'ifrs-full': {
        DividendsPaid: {
          units: {
            TWD: [
              {
                end: '2024-12-31',
                val: 1,
                fy: 2024,
                fp: 'FY',
                form: '20-F',
                filed: '2025-04-17',
              },
            ],
          },
        },
      },
    };
    const rows = extractMetric(localCurrencyOnly, ['DividendsPaid'], 'Y');
    expect(rows).toHaveLength(1);
    expect(rows[0]._secUnit).toBe('TWD');
    expect(rows[0]._currency).toBe('TWD');
  });

  test('prefers USD across aliases but accepts custom taxonomies', () => {
    const facts = {
      'custom-company': {
        LocalRevenue: {
          units: {
            TWD: [
              {
                end: '2024-12-31',
                val: 3_000,
                fy: 2024,
                fp: 'FY',
                form: '20-F',
                filed: '2025-04-17',
              },
            ],
          },
        },
        Revenue: {
          units: {
            USD: [
              {
                end: '2024-12-31',
                val: 100,
                fy: 2024,
                fp: 'FY',
                form: '20-F',
                filed: '2025-04-17',
              },
            ],
          },
        },
      },
    };
    expect(hasUsableFacts(facts)).toBe(true);
    const rows = extractMetric(facts, ['LocalRevenue', 'Revenue'], 'Y');
    const localRows = extractMetric(facts, ['LocalRevenue', 'Revenue'], 'Y', {
      preferUsd: false,
      preferredCurrency: 'TWD',
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].val).toBe(100);
    expect(rows[0]._currency).toBe('USD');
    expect(rows[0]._taxonomy).toBe('custom-company');
    expect(localRows).toHaveLength(1);
    expect(localRows[0].val).toBe(3_000);
    expect(localRows[0]._currency).toBe('TWD');
  });

  test('keeps 6-K facts in a separate interim mode', () => {
    const interim = {
      'ifrs-full': {
        Revenue: {
          units: {
            USD: [
              {
                start: '2024-01-01',
                end: '2024-06-30',
                val: 1,
                fy: null,
                fp: null,
                form: '6-K',
                filed: '2024-10-18',
              },
            ],
          },
        },
      },
    };
    expect(extractMetric(interim, ['Revenue'], 'Q')).toEqual([]);
    const rows = extractMetric(interim, ['Revenue'], 'I');
    expect(rows).toHaveLength(1);
    expect(rows[0]._periodKey).toBe('2024-06-30|2024-01-01');
    expect(rows[0]._periodLabel).toBe('2024 H1');
    expect(inspectReporting(interim, rows)).toEqual({
      availableTaxonomies: ['ifrs-full'],
      availableForms: ['6-K'],
      availableCurrencies: ['USD'],
      usedTaxonomies: ['ifrs-full'],
      usedForms: ['6-K'],
      usedCurrencies: ['USD'],
    });
  });

  test('keeps US 10-K and 10-Q support', () => {
    const facts = {
      'us-gaap': {
        Revenues: {
          units: {
            USD: [
              {
                start: '2024-01-01',
                end: '2024-12-31',
                val: 100,
                fy: 2024,
                fp: 'FY',
                form: '10-K',
                filed: '2025-02-01',
                frame: 'CY2024',
              },
              {
                start: '2025-01-01',
                end: '2025-03-31',
                val: 30,
                fy: 2025,
                fp: 'Q1',
                form: '10-Q',
                filed: '2025-05-01',
                frame: 'CY2025Q1',
              },
            ],
          },
        },
      },
    };

    expect(extractMetric(facts, ['Revenues'], 'Y').map((row) => row._periodKey)).toEqual([
      '2024-12-31',
    ]);
    const quarterly = extractMetric(facts, ['Revenues'], 'Q');
    expect(quarterly.map((row) => row._periodKey).sort()).toEqual(['2024-12-31|FY', '2025-03-31']);
    expect(Object.fromEntries(periodLabels(quarterly, 'Q'))).toEqual({
      '2024-12-31|FY': '2024 FY',
      '2025-03-31': '2025 Q1',
    });
  });
});

const usGaap = (concept: string, rows: object[], unit = 'USD') => ({
  'us-gaap': { [concept]: { units: { [unit]: rows } } },
});
const byKey = (rows: Array<{ _periodKey: string; val?: unknown }>) =>
  Object.fromEntries(rows.map((row) => [row._periodKey, row.val]));

describe('period keys come from the fact dates, not the filing fy/fp (real SEC rows)', () => {
  // AAPL revenue: the fy 2026 Q1 10-Q also reports the prior-year quarter, and the Q3 10-Q a
  // 9-month total, all under fy 2026.
  const aaplRevenue = usGaap('RevenueFromContractWithCustomerExcludingAssessedTax', [
    { start: '2024-09-29', end: '2025-09-27', val: 416161000000, accn: '0000320193-25-000079', fy: 2025, fp: 'FY', form: '10-K', filed: '2025-10-31', frame: 'CY2025' },
    { start: '2024-09-29', end: '2024-12-28', val: 124300000000, accn: '0000320193-26-000006', fy: 2026, fp: 'Q1', form: '10-Q', filed: '2026-01-30', frame: 'CY2024Q4' },
    { start: '2025-09-28', end: '2025-12-27', val: 143756000000, accn: '0000320193-26-000006', fy: 2026, fp: 'Q1', form: '10-Q', filed: '2026-01-30', frame: 'CY2025Q4' },
    { start: '2024-09-29', end: '2025-06-28', val: 313695000000, accn: '0000320193-26-000020', fy: 2026, fp: 'Q3', form: '10-Q', filed: '2026-07-31' },
    { start: '2025-03-30', end: '2025-06-28', val: 94036000000, accn: '0000320193-26-000020', fy: 2026, fp: 'Q3', form: '10-Q', filed: '2026-07-31', frame: 'CY2025Q2' },
    { start: '2025-09-28', end: '2026-06-27', val: 364357000000, accn: '0000320193-26-000020', fy: 2026, fp: 'Q3', form: '10-Q', filed: '2026-07-31' },
    { start: '2026-03-29', end: '2026-06-27', val: 109417000000, accn: '0000320193-26-000020', fy: 2026, fp: 'Q3', form: '10-Q', filed: '2026-07-31', frame: 'CY2026Q2' },
  ]);

  test('AAPL: the fiscal quarter shows its own 3-month value, comparatives and YTD stay out', () => {
    const rows = extractMetric(aaplRevenue, ['RevenueFromContractWithCustomerExcludingAssessedTax'], 'Q');
    expect(byKey(rows)).toEqual({
      '2025-09-27|FY': 416161000000,
      // Q4: the year minus the nine months to date with the same start (deriveQ4, F10)
      '2025-09-27': 416161000000 - 313695000000,
      '2024-12-28': 124300000000,
      '2025-12-27': 143756000000,
      '2025-06-28': 94036000000,
      '2026-06-27': 109417000000,
    });
    const labels = periodLabels(rows, 'Q');
    expect(labels.get('2025-09-27')).toBe('2025 Q4');
    expect(labels.get('2025-12-27')).toBe('2026 Q1');
    expect(labels.get('2024-12-28')).toBe('2025 Q1');
    expect(labels.get('2026-06-27')).toBe('2026 Q3');
    expect(labels.get('2025-09-27|FY')).toBe('2025 FY');
  });

  test('AAPL: Q2 and Q3 operating cash flow are differences of year-to-date totals', () => {
    const ocf = usGaap('NetCashProvidedByUsedInOperatingActivities', [
      { start: '2025-09-28', end: '2025-12-27', val: 53925000000, accn: '0000320193-26-000006', fy: 2026, fp: 'Q1', form: '10-Q', filed: '2026-01-30' },
      { start: '2025-09-28', end: '2026-03-28', val: 82627000000, accn: '0000320193-26-000013', fy: 2026, fp: 'Q2', form: '10-Q', filed: '2026-05-01' },
      { start: '2025-09-28', end: '2026-06-27', val: 116996000000, accn: '0000320193-26-000020', fy: 2026, fp: 'Q3', form: '10-Q', filed: '2026-07-31' },
    ]);
    const rows = extractMetric(ocf, ['NetCashProvidedByUsedInOperatingActivities'], 'Q');
    expect(byKey(rows)).toEqual({
      '2025-12-27': 53925000000,
      '2026-03-28': 28702000000,
      '2026-06-27': 34369000000,
    });
    expect(rows.map((row) => row._derived)).toEqual([false, true, true]);
  });

  test('per-share values are never derived from year-to-date differences', () => {
    const eps = usGaap(
      'EarningsPerShareDiluted',
      [
        { start: '2025-09-28', end: '2025-12-27', val: 2.84, accn: '0000320193-26-000006', fy: 2026, fp: 'Q1', form: '10-Q', filed: '2026-01-30' },
        { start: '2025-09-28', end: '2026-03-28', val: 4.5, accn: '0000320193-26-000013', fy: 2026, fp: 'Q2', form: '10-Q', filed: '2026-05-01' },
      ],
      'USD/shares',
    );
    expect(byKey(extractMetric(eps, ['EarningsPerShareDiluted'], 'Q'))).toEqual({ '2025-12-27': 2.84 });
  });

  test('CRWD: a filing tagged with the wrong fy does not mislabel or merge quarters', () => {
    // CRWD tagged its fiscal 2026 Q1 10-Q (quarter ending 2025-04-30) as fy 2025, like fiscal 2025 Q1.
    const crwd = usGaap('RevenueFromContractWithCustomerIncludingAssessedTax', [
      { start: '2023-02-01', end: '2023-04-30', val: 692580000, accn: '0001535527-24-000013', fy: 2025, fp: 'Q1', form: '10-Q', filed: '2024-06-05', frame: 'CY2023Q1' },
      { start: '2024-02-01', end: '2024-04-30', val: 921036000, accn: '0001535527-24-000013', fy: 2025, fp: 'Q1', form: '10-Q', filed: '2024-06-05' },
      { start: '2024-02-01', end: '2024-07-31', val: 1884908000, accn: '0001535527-24-000020', fy: 2025, fp: 'Q2', form: '10-Q', filed: '2024-08-29' },
      { start: '2024-05-01', end: '2024-07-31', val: 963872000, accn: '0001535527-24-000020', fy: 2025, fp: 'Q2', form: '10-Q', filed: '2024-08-29' },
      { start: '2024-02-01', end: '2025-01-31', val: 3953624000, accn: '0001535527-26-000010', fy: 2026, fp: 'FY', form: '10-K', filed: '2026-03-05', frame: 'CY2024' },
      { start: '2024-02-01', end: '2024-04-30', val: 921036000, accn: '0001535527-25-000019', fy: 2025, fp: 'Q1', form: '10-Q', filed: '2025-06-04', frame: 'CY2024Q1' },
      { start: '2025-02-01', end: '2025-04-30', val: 1103434000, accn: '0001535527-25-000019', fy: 2025, fp: 'Q1', form: '10-Q', filed: '2025-06-04' },
    ]);
    const rows = extractMetric(crwd, ['RevenueFromContractWithCustomerIncludingAssessedTax'], 'Q');
    expect(byKey(rows)['2025-04-30']).toBe(1103434000);
    expect(byKey(rows)['2024-04-30']).toBe(921036000);
    expect(Object.fromEntries(periodLabels(rows, 'Q'))).toEqual({
      '2023-04-30': '2024 Q1',
      '2024-04-30': '2025 Q1',
      '2024-07-31': '2025 Q2',
      '2025-01-31|FY': '2025 FY',
      '2025-04-30': '2026 Q1',
    });
  });

  test('6-K: 3-month and year-to-date values ending on the same date stay apart', () => {
    // ASM (Avino) 6-K for the quarter ending 2025-06-30, revenue and the balance sheet.
    const asm = {
      'us-gaap': {
        Revenues: {
          units: {
            USD: [
              { start: '2025-01-01', end: '2025-06-30', val: 40641000, accn: '0001477932-25-005795', fy: 2025, fp: 'Q2', form: '6-K', filed: '2025-08-13' },
              { start: '2025-04-01', end: '2025-06-30', val: 21805000, accn: '0001477932-25-005795', fy: 2025, fp: 'Q2', form: '6-K', filed: '2025-08-13' },
            ],
          },
        },
        Assets: {
          units: { USD: [{ end: '2025-06-30', val: 1, accn: '0001477932-25-005795', fy: 2025, fp: 'Q2', form: '6-K', filed: '2025-08-13' }] },
        },
      },
    };
    expect(byKey(extractMetric(asm, ['Revenues'], 'I'))).toEqual({
      '2025-06-30|2025-01-01': 40641000,
      '2025-06-30|2025-04-01': 21805000,
    });
    // The balance sheet belongs to both columns.
    expect(Object.keys(byKey(extractMetric(asm, ['Assets'], 'I'))).sort()).toEqual([
      '2025-06-30|2025-01-01',
      '2025-06-30|2025-04-01',
    ]);
  });

  test('annual mode keeps only 52/53-week durations and labels by the fiscal year', () => {
    // ABBV tags GrossProfit in its 10-K only for the fourth quarter.
    const abbv = {
      'us-gaap': {
        GrossProfit: {
          units: { USD: [{ start: '2025-10-01', end: '2025-12-31', val: 12066000000, accn: '0001551152-26-000008', fy: 2025, fp: 'FY', form: '10-K', filed: '2026-02-20' }] },
        },
        RevenueFromContractWithCustomerExcludingAssessedTax: {
          units: { USD: [{ start: '2025-01-01', end: '2025-12-31', val: 61160000000, accn: '0001551152-26-000008', fy: 2025, fp: 'FY', form: '10-K', filed: '2026-02-20' }] },
        },
        CostOfGoodsAndServicesSold: {
          units: { USD: [{ start: '2025-01-01', end: '2025-12-31', val: 18204000000, accn: '0001551152-26-000008', fy: 2025, fp: 'FY', form: '10-K', filed: '2026-02-20' }] },
        },
      },
    };
    const grossProfit = extractMetric(abbv, ['GrossProfit'], 'Y');
    expect(grossProfit).toEqual([]);
    const revenue = extractMetric(abbv, ['RevenueFromContractWithCustomerExcludingAssessedTax'], 'Y');
    const cost = extractMetric(abbv, ['CostOfGoodsAndServicesSold'], 'Y');
    expect(byKey(withGrossProfitFallback(grossProfit, revenue, cost))).toEqual({ '2025-12-31': 42956000000 });
  });
});

describe('period keys on the repository cache', () => {
  test('AAPL and NVDA quarters match the reported quarters', () => {
    const aapl = loadFixture('AAPL');
    const nvda = loadFixture('NVDA');
    if (!aapl || !nvda) return;
    const revenue = ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues'];
    const aaplQ = extractMetric(normalizeFacts(aapl), revenue, 'Q');
    const nvdaQ = extractMetric(normalizeFacts(nvda), revenue, 'Q');
    const valueOf = (rows: any[], label: string) => {
      const labels = periodLabels(rows, 'Q');
      return rows.find((row) => labels.get(row._periodKey) === label)?.val;
    };
    expect(valueOf(aaplQ, '2026 Q1')).toBe(143756000000);
    expect(valueOf(aaplQ, '2026 Q3')).toBe(109417000000);
    expect(valueOf(nvdaQ, '2027 Q2')).toBe(96221000000);
  });

  test('WMT: revenue and assets of one fiscal year share one annual column', () => {
    const doc = loadFixture('WMT');
    if (!doc) return;
    const facts = normalizeFacts(doc);
    const revenue = extractMetric(facts, ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues'], 'Y');
    const assets = extractMetric(facts, ['Assets'], 'Y');
    const labels = periodLabels([...revenue, ...assets], 'Y');
    expect(labels.get('2026-01-31')).toBe('2026');
    expect(revenue.find((row) => row._periodKey === '2026-01-31')?.val).toBe(706413000000);
    expect(assets.some((row) => row._periodKey === '2026-01-31')).toBe(true);
    expect(new Set(labels.values()).size).toBe(labels.size);
  });
});

describe('concept priority across aliases (real SEC rows)', () => {
  const tenK = (accn: string, filed: string, fy: number) => ({ accn, filed, fy, fp: 'FY', form: '10-K' });

  test('APP: NetIncomeLoss beats an alias of the same filing that carries a frame', () => {
    const facts = {
      'us-gaap': {
        NetIncomeLoss: { units: { USD: [{ start: '2024-01-01', end: '2024-12-31', val: 1579776000, ...tenK('0001751008-26-000010', '2026-02-19', 2025) }] } },
        NetIncomeLossAvailableToCommonStockholdersBasic: {
          units: { USD: [{ start: '2024-01-01', end: '2024-12-31', val: 1577059000, ...tenK('0001751008-26-000010', '2026-02-19', 2025), frame: 'CY2024' }] },
        },
        ProfitLoss: { units: { USD: [{ start: '2024-01-01', end: '2024-12-31', val: 1579776000, ...tenK('0001751008-25-000018', '2025-02-27', 2024), frame: 'CY2024' }] } },
      },
    };
    const rows = extractMetric(facts, ['NetIncomeLoss', 'NetIncomeLossAvailableToCommonStockholdersBasic', 'ProfitLoss'], 'Y');
    expect(rows).toHaveLength(1);
    expect(rows[0]._concept).toBe('NetIncomeLoss');
    expect(rows[0].val).toBe(1579776000);
  });

  test('a lower-priority alias in a newer filing does not replace the preferred concept', () => {
    const facts = {
      'us-gaap': {
        EarningsPerShareBasic: { units: { 'USD/shares': [{ start: '2024-01-01', end: '2024-12-31', val: 2.0, ...tenK('a-1', '2025-02-01', 2024) }] } },
        EarningsPerShareDiluted: { units: { 'USD/shares': [{ start: '2024-01-01', end: '2024-12-31', val: 1.9, ...tenK('a-2', '2026-02-01', 2025) }] } },
      },
    };
    const rows = extractMetric(facts, ['EarningsPerShareBasic', 'EarningsPerShareDiluted'], 'Y');
    expect(rows.map((row) => [row._concept, row.val])).toEqual([['EarningsPerShareBasic', 2.0]]);
  });

  test('ALLY revenue: the largest revenue of the filing is the total, not fee revenue', () => {
    const facts = {
      'us-gaap': {
        RevenueFromContractWithCustomerExcludingAssessedTax: {
          units: { USD: [{ start: '2025-01-01', end: '2025-12-31', val: 1244000000, ...tenK('0000040729-26-000005', '2026-02-25', 2025), frame: 'CY2025' }] },
        },
        Revenues: {
          units: { USD: [{ start: '2025-01-01', end: '2025-12-31', val: 7914000000, ...tenK('0000040729-26-000005', '2026-02-25', 2025), frame: 'CY2025' }] },
        },
      },
    };
    const keys = ['RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues'];
    expect(extractMetric(facts, keys, 'Y')[0].val).toBe(1244000000);
    expect(extractMetric(facts, keys, 'Y', {}, { maxOf: keys })[0].val).toBe(7914000000);
  });

  test('PM revenue: excise-inclusive revenue is only a fallback outside maxOf', () => {
    const row = { start: '2020-01-01', end: '2020-12-31', ...tenK('0001413329-23-000025', '2023-02-10', 2022), frame: 'CY2020' };
    const facts = {
      'us-gaap': {
        RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: [{ ...row, val: 28694000000 }] } },
        RevenueFromContractWithCustomerIncludingAssessedTax: { units: { USD: [{ ...row, val: 76047000000 }] } },
      },
    };
    const keys = ['RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax'];
    expect(extractMetric(facts, keys, 'Y', {}, { maxOf: [keys[0]] })[0].val).toBe(28694000000);
    const excluded = { 'us-gaap': { RevenueFromContractWithCustomerIncludingAssessedTax: facts['us-gaap'].RevenueFromContractWithCustomerIncludingAssessedTax } };
    expect(extractMetric(excluded, keys, 'Y', {}, { maxOf: [keys[0]] })[0].val).toBe(76047000000);
  });
});

describe('a sub-line of the same filing is not the total (partBelow, cost of revenue)', () => {
  const tenK = (accn: string, filed: string) => ({ accn, filed, fy: 2025, fp: 'FY', form: '10-K', start: '2024-01-01', end: '2024-12-31' });
  const keys = ['CostOfGoodsAndServicesSold', 'CostOfRevenue'];

  test('CAT FY2024: CostOfGoodsAndServicesSold 33 next to CostOfRevenue 40,199 of the same 10-K is a part', () => {
    const facts = {
      'us-gaap': {
        CostOfGoodsAndServicesSold: { units: { USD: [{ ...tenK('0000018230-26-000008', '2026-02-13'), val: 33000000 }] } },
        CostOfRevenue: { units: { USD: [{ ...tenK('0000018230-26-000008', '2026-02-13'), val: 40199000000 }] } },
      },
    };
    expect(extractMetric(facts, keys, 'Y')[0]).toMatchObject({ _concept: 'CostOfGoodsAndServicesSold', val: 33000000 });
    expect(extractMetric(facts, keys, 'Y', {}, { partBelow: 0.5 })[0]).toMatchObject({ _concept: 'CostOfRevenue', val: 40199000000 });
  });

  test('the first alias stays when it is at least half of the other, or the other is in another filing', () => {
    const close = {
      'us-gaap': {
        CostOfGoodsAndServicesSold: { units: { USD: [{ ...tenK('a-1', '2025-02-01'), val: 900 }] } },
        CostOfRevenue: { units: { USD: [{ ...tenK('a-1', '2025-02-01'), val: 1000 }] } },
      },
    };
    expect(extractMetric(close, keys, 'Y', {}, { partBelow: 0.5 })[0]).toMatchObject({ _concept: 'CostOfGoodsAndServicesSold', val: 900 });
    const apart = {
      'us-gaap': {
        CostOfGoodsAndServicesSold: { units: { USD: [{ ...tenK('a-2', '2026-02-01'), val: 30 }] } },
        CostOfRevenue: { units: { USD: [{ ...tenK('a-1', '2025-02-01'), val: 1000 }] } },
      },
    };
    expect(extractMetric(apart, keys, 'Y', {}, { partBelow: 0.5 })[0]).toMatchObject({ _concept: 'CostOfGoodsAndServicesSold', val: 30 });
    const alone = { 'us-gaap': { CostOfGoodsAndServicesSold: apart['us-gaap'].CostOfGoodsAndServicesSold } };
    expect(extractMetric(alone, keys, 'Y', {}, { partBelow: 0.5 })[0].val).toBe(30);
  });

  test('only a later concept is the total: the Q4 of a part listed last keeps its year (SPGI Depreciation)', () => {
    const year = tenK('k-1', '2025-02-01');
    const nine = { accn: 'q-3', filed: '2024-11-01', fy: 2024, fp: 'Q3', form: '10-Q', start: '2024-01-01', end: '2024-09-30' };
    const facts = {
      'us-gaap': {
        CostOfGoodsAndServicesSold: { units: { USD: [{ ...year, val: 1000 }] } },
        CostOfRevenue: { units: { USD: [{ ...year, val: 110 }, { ...nine, val: 80 }] } },
      },
    };
    const q = extractMetric(facts, keys, 'Q', {}, { partBelow: 0.5 });
    expect(q.find((row) => row._periodKey === '2024-12-31')).toMatchObject({ _concept: 'CostOfRevenue', val: 30 });
  });

  test('an excluded concept is not read and makes no other one a part (WFC D&A with accretion)', () => {
    const year = tenK('k-1', '2025-02-01');
    const facts = {
      'us-gaap': {
        CostOfGoodsAndServicesSold: { units: { USD: [{ ...year, val: 1700 }] } },
        CostOfRevenue: { units: { USD: [{ ...year, val: 7713 }] } },
      },
    };
    expect(extractMetric(facts, keys, 'Y', {}, { partBelow: 0.5 })[0].val).toBe(7713);
    expect(extractMetric(facts, keys, 'Y', {}, { partBelow: 0.5, exclude: [{ concept: 'CostOfRevenue' }] })[0].val).toBe(1700);
    expect(extractMetric(facts, ['CostOfRevenue'], 'Y', {}, { exclude: [{ concept: 'CostOfRevenue' }] })).toEqual([]);
  });

  test('an exclusion can be limited to a form and to the filings of a time span (KEY, LPX D&A)', () => {
    const row = (val: number, form: string, filed: string) => ({ start: '2024-01-01', end: '2024-12-31', val, form, filed, accn: filed });
    const facts = { 'us-gaap': { Cost: { units: { USD: [row(1, '10-K', '2025-02-01'), row(2, '10-K/A', '2025-06-01'), row(3, '10-K', '2026-02-01')] } } } };
    const read = (limits: object) => extractMetric(facts, ['Cost'], 'Y', {}, { exclude: [{ concept: 'Cost', ...limits }] })[0]?.val;
    expect(read({ filedFrom: '2026-02-01' })).toBe(2);
    expect(read({ filedFrom: '2025-06-01' })).toBe(1);
    expect(read({ filedBefore: '2026-02-01' })).toBe(3);
    expect(read({ filedFrom: '2025-06-01', filedBefore: '2026-02-01' })).toBe(3);
    expect(read({ form: '10-K' })).toBeUndefined();
    expect(read({ form: '10-Q' })).toBe(3);
  });

  test('the newest filing with both concepts decides for the others (LPX 2017, CNS 2021)', () => {
    const first = { ...tenK('k-1', '2025-02-01'), val: 3 };
    const later = tenK('k-2', '2026-02-01');
    const facts = (part: number, whole: number, firstWhole?: number) => ({
      'us-gaap': {
        CostOfGoodsAndServicesSold: { units: { USD: [first, { ...later, val: part }] } },
        CostOfRevenue: { units: { USD: [...(firstWhole ? [{ ...first, val: firstWhole }] : []), { ...later, val: whole }] } },
      },
    });
    expect(extractMetric(facts(3, 123), keys, 'Y', {}, { partBelow: 0.5 }).map((row) => row.val)).toEqual([123]);
    expect(extractMetric(facts(3, 4, 12), keys, 'Y', {}, { partBelow: 0.5 }).map((row) => row.val)).toEqual([3]);
  });
});

describe('quarters of the full tag (derivedByConcept, partBelow)', () => {
  const tenQ = (start: string, end: string, val: number, accn = 'q-2') => ({ accn, filed: '2026-08-01', fy: 2026, fp: 'Q2', form: '10-Q', start, end, val });
  const keys = ['DepreciationDepletionAndAmortization', 'Depreciation'];
  const quarter = (facts: any, options: any) => extractMetric(facts, keys, 'Q', {}, options).find((row) => row._periodKey === '2026-06-30');

  test('the order of the concepts decides before reported or derived', () => {
    const facts = {
      'us-gaap': {
        DepreciationDepletionAndAmortization: { units: { USD: [tenQ('2026-01-01', '2026-03-31', 1100, 'q-1'), tenQ('2026-01-01', '2026-06-30', 2200)] } },
        Depreciation: { units: { USD: [tenQ('2026-04-01', '2026-06-30', 200)] } },
      },
    };
    expect(quarter(facts, {})).toMatchObject({ val: 200, _concept: 'Depreciation' });
    expect(quarter(facts, { derivedByConcept: true })).toMatchObject({ val: 1100, _derived: true });
  });

  test('a reported quarter far below the difference of its totals is dropped, a difference above its total proves nothing', () => {
    const facts = (first: number) => ({
      'us-gaap': {
        DepreciationDepletionAndAmortization: {
          units: { USD: [tenQ('2026-01-01', '2026-03-31', first, 'q-1'), tenQ('2026-01-01', '2026-06-30', 110), tenQ('2026-04-01', '2026-06-30', 9)] },
        },
      },
    });
    expect(quarter(facts(55), { partBelow: 0.5 })?.val).toBe(55);
    expect(quarter(facts(-55), { partBelow: 0.5 })?.val).toBe(9);
  });
});

describe('quarters with depreciation alone (withoutDepreciationOnly)', () => {
  const fact = (key: string, start: string, val: number, concept: string) =>
    ({ _periodKey: key, start, end: key.split('|')[0], val, _concept: concept, _currency: 'USD' }) as unknown as ExtractedFact;
  const run = (yearDepreciation: number) => {
    const year = fact('2025-12-31|FY', '2025-01-01', 300, 'Depreciation + AmortizationOfIntangibleAssets');
    const quarter = fact('2026-03-31', '2026-01-01', 30, 'Depreciation');
    const plain = [fact('2025-12-31|FY', '2025-01-01', yearDepreciation, 'Depreciation'), quarter];
    return withoutDepreciationOnly([year, quarter], plain).map((row) => row._periodKey);
  };

  test('empty when over a third of the newest year is amortization, kept otherwise', () => {
    expect(run(120)).toEqual(['2025-12-31|FY']);
    expect(run(250)).toEqual(['2025-12-31|FY', '2026-03-31']);
  });
});

describe('share counts in units (withShareScale)', () => {
  const count = (key: string, val: number, filed = '2025-02-01') =>
    ({ _periodKey: key, val, filed, _concept: 'CommonStockSharesOutstanding' }) as unknown as ExtractedFact;
  const run = (rows: ExtractedFact[], implied: Record<string, number>, others: ExtractedFact[] = [], filed = '2025-02-01') =>
    withShareScale(rows, (key) => (implied[key] ? [{ implied: implied[key], eps: 1, filed }] : []), () => others).map((row) => row.val);

  test('millions and thousands typed as units, and 1000 times too many', () => {
    expect(run([count('2024', 700)], { 2024: 7e8 })).toEqual([7e8]);
    expect(run([count('2024', 3e4)], { 2024: 3e7 })).toEqual([3e7]);
    expect(run([count('2024', 7e10)], { 2024: 7e7 })).toEqual([7e7]);
  });

  test('a neighbour that agrees with its own EPS makes the EPS the error', () => {
    expect(run([count('2023', 5e7), count('2024', 5.1e7)], { 2023: 5e7, 2024: 5e4 })).toEqual([5e7, 5.1e7]);
  });

  test('0 or a small class is replaced by another count of the period', () => {
    expect(run([count('2024', 0)], { 2024: 3e8 }, [count('2024', 3.1e8)])).toEqual([3.1e8]);
    expect(run([count('2024', 8000)], { 2024: 2.93e8 }, [count('2024', 2.9e8)])).toEqual([2.9e8]);
  });

  test('without EPS both neighbours decide, over a run of broken counts too', () => {
    expect(run([count('2016', 1e8), count('2017', 1.2e5), count('2018', 1.5e8)], {})).toEqual([1e8, 1.2e8, 1.5e8]);
    expect(run([count('2016', 1e8), count('2017', 1.2e5), count('2018', 1.2e5), count('2019', 1.5e8)], {})).toEqual([1e8, 1.2e8, 1.2e8, 1.5e8]);
    expect(run([count('2016', 1e8), count('2017', 1.2e5)], {})).toEqual([1e8, 1.2e5]);
  });

  test('a count restated after a reverse split is left alone', () => {
    const rows = [count('2014', 3e5, '2026-01-01'), count('2015', 3e5)];
    expect(run(rows, { 2014: 3e8, 2015: 3e5 })).toEqual([3e5, 3e5]);
  });
});

describe('total debt (values in $M from the cache)', () => {
  const parts = (values: Record<string, number>) => (concept: string) => values[concept];

  test('JNJ 2025: noncurrent + DebtCurrent, LongTermDebt already holds the current maturities', () => {
    expect(
      totalDebt(parts({ LongTermDebtNoncurrent: 39438, LongTermDebt: 41438, DebtCurrent: 8500, ShortTermBorrowings: 8495 })),
    ).toBe(47938);
  });

  test('T and TSLA 2025: LongTermDebt is not added to DebtCurrent', () => {
    expect(totalDebt(parts({ LongTermDebt: 134718, DebtCurrent: 9011 }))).toBe(134718);
    expect(totalDebt(parts({ LongTermDebt: 6584, DebtCurrent: 1569 }))).toBe(6584);
  });

  test('without a current part the total LongTermDebt is used, plus separate short-term borrowings', () => {
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 31067, LongTermDebt: 40294 }))).toBe(40294);
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 100, LongTermDebtCurrent: 10, CommercialPaper: 5 }))).toBe(115);
    expect(totalDebt(parts({}))).toBeNull();
  });

  test('AMD and ICE FY2025: ShortTermBorrowings equal to LongTermDebtCurrent is one line tagged twice (F5)', () => {
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 2348, LongTermDebtCurrent: 874, ShortTermBorrowings: 874 }))).toBe(3222);
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 18609, LongTermDebtCurrent: 1035, ShortTermBorrowings: 1035, CommercialPaper: 1035 }))).toBe(19644);
    // TMUS 2020: LongTermDebt 71,125 also holds debt to affiliates, so the noncurrent branch wins
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 61830, LongTermDebt: 71125, LongTermDebtCurrent: 4579, ShortTermBorrowings: 4579 }))).toBe(66409);
  });

  test('borrowings close to but not equal to the current maturities are both counted (AAPL 2021 Q3, WMT 2017 Q2)', () => {
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 105752, LongTermDebtCurrent: 8039, CommercialPaper: 8000 }))).toBe(121791);
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 33706, LongTermDebtCurrent: 3254, ShortTermBorrowings: 3262 }))).toBe(40222);
  });

  test('CVX FY2024 and JPM FY2025: only a current part is tagged, so the total is unknown (F5)', () => {
    expect(totalDebt(parts({ DebtCurrent: 12656 }))).toBeNull();
    expect(totalDebt(parts({ ShortTermBorrowings: 64776 }))).toBeNull();
    expect(totalDebt(parts({ LongTermDebtCurrent: 10, CommercialPaper: 5 }))).toBeNull();
  });

  test('debt with finance leases fills only a missing part (F5 aliases)', () => {
    // noncurrent with leases + DebtCurrent, current maturities with leases + noncurrent
    expect(totalDebt(parts({ LongTermDebtAndCapitalLeaseObligations: 100, DebtCurrent: 20 }))).toBe(120);
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 100, LongTermDebtAndCapitalLeaseObligationsCurrent: 15, ShortTermBorrowings: 5 }))).toBe(120);
    // a tagged LongTermDebtNoncurrent, LongTermDebt or LongTermDebtCurrent keeps its place
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 90, LongTermDebtAndCapitalLeaseObligations: 100, DebtCurrent: 20 }))).toBe(110);
    expect(totalDebt(parts({ LongTermDebt: 130, LongTermDebtAndCapitalLeaseObligations: 100, ShortTermBorrowings: 4 }))).toBe(134);
    expect(totalDebt(parts({ LongTermDebtNoncurrent: 100, LongTermDebtCurrent: 10, LongTermDebtAndCapitalLeaseObligationsCurrent: 12 }))).toBe(110);
  });

  test('combined debt, then the note lines REITs tag, only when no long-term part exists', () => {
    expect(totalDebt(parts({ DebtLongtermAndShorttermCombinedAmount: 500, DebtCurrent: 50 }))).toBe(500);
    expect(totalDebt(parts({ DebtLongtermAndShorttermCombinedAmount: 500, LongTermDebt: 400 }))).toBe(400);
    // notes (first of NotesPayable, SeniorNotes, UnsecuredDebt) + secured + line of credit + short-term borrowings
    expect(totalDebt(parts({ NotesPayable: 300, SeniorNotes: 280, SecuredDebt: 40, LineOfCredit: 10, CommercialPaper: 5 }))).toBe(355);
    expect(totalDebt(parts({ SeniorNotes: 280, UnsecuredDebt: 290 }))).toBe(280);
    // a revolver tagged as both LineOfCredit and ShortTermBorrowings counts once
    expect(totalDebt(parts({ SeniorNotes: 300, LineOfCredit: 50, ShortTermBorrowings: 50 }))).toBe(350);
    // without the notes the secured debt or the line of credit alone is no total (MET FY2025)
    expect(totalDebt(parts({ SecuredDebt: 352, ShortTermBorrowings: 355 }))).toBeNull();
    expect(totalDebt(parts({ LineOfCredit: 50 }))).toBeNull();
  });
});

describe('ratios over equity (F11)', () => {
  test('MCD FY2025 ROE and LOW FY2025 Debt/Equity: negative equity is not meaningful', () => {
    expect(equityRatio(8563, -1791)).toEqual({ value: null, nm: 'negativeEquity' });
    expect(equityRatio(39819, -9917)).toEqual({ value: null, nm: 'negativeEquity' });
    expect(equityRatio(10, 0)).toEqual({ value: null, nm: 'negativeEquity' });
  });

  test('positive equity gives the ratio, a missing input gives nothing', () => {
    expect(equityRatio(-50, 200)).toEqual({ value: -0.25 });
    expect(equityRatio(undefined, -5)).toEqual({ value: null });
    expect(equityRatio(5, undefined)).toEqual({ value: null });
  });
});

describe('share count for per-share values (F4)', () => {
  const count = (val: number, concept = 'CommonStockSharesOutstanding') => ({ val, concept });
  const checks = (netIncome: number, ...eps: number[]) => eps.map((value) => impliedShares(netIncome, value)!);

  test('implied shares need net income and EPS of the same sign', () => {
    expect(impliedShares(8563e6, 12)).toEqual({ implied: 8563e6 / 12, eps: 12 });
    expect(impliedShares(1289e6, -2.66)).toBeNull(); // ALLY FY2015: preferred dividends turn the EPS negative
    expect(impliedShares(0, 1)).toBeNull();
    expect(impliedShares(5, undefined)).toBeNull();
  });

  test('MCD FY2025: 716.4 shares typed for 716.4 million is not used', () => {
    expect(perShareCount(count(716.4, 'WeightedAverageNumberOfDilutedSharesOutstanding'), [], checks(8563e6, 11.95))).toEqual({
      count: null,
      issue: 'scale',
    });
  });

  test('HEI FY2020: one class of two is replaced by the diluted weighted count that matches EPS', () => {
    const diluted = count(137.3e6, 'WeightedAverageNumberOfDilutedSharesOutstanding');
    expect(perShareCount(count(54.2e6), [diluted], checks(314e6, 2.29))).toEqual({ count: 137.3e6, concept: diluted.concept });
  });

  test('WIX FY2020: a count that matches its neighbours stays when EPS is 1000 times off', () => {
    const shown = count(56.03e6);
    expect(perShareCount(shown, [], checks(-166.9e6, -3070), [52.4e6])).toEqual({ count: 56.03e6, concept: shown.concept });
    expect(perShareCount(shown, [], checks(-166.9e6, -3070))).toEqual({ count: null, issue: 'scale' });
  });

  test('SIRI FY2022: a count on the old basis next to EPS restated on the new one is not used', () => {
    const weighted = count(368e6, 'WeightedAverageNumberOfDilutedSharesOutstanding');
    expect(perShareCount(count(3891e6), [weighted], checks(908e6, 2.96, 3.22))).toEqual({ count: null, issue: 'basis' });
    // without a second count of the period there is no evidence of another basis (DUOL 2021 Q1 before its IPO)
    expect(perShareCount(count(12.9e6), [], checks(-0.176e6, -1.04))).toEqual({ count: 12.9e6, concept: 'CommonStockSharesOutstanding' });
  });

  test('ICE 2015 Q2: consistent with basic EPS is enough when diluted EPS is a tagging error', () => {
    expect(perShareCount(count(555e6), [], checks(283e6, 22400000, 0.51)).count).toBe(555e6);
  });

  test('CRWD 2020 Q2: EPS below 0.10 does not swap in another count', () => {
    const shown = count(216.7e6, 'WeightedAverageNumberOfShareOutstandingBasicAndDiluted');
    const wrong = count(866.8e6, 'WeightedAverageNumberOfDilutedSharesOutstanding');
    expect(perShareCount(shown, [wrong], checks(-29.874e6, -0.035)).count).toBe(216.7e6);
  });

  test('a zero or negative count is replaced by a matching one or not used (OXY 2016 Q1, SIRI FY2023)', () => {
    const weighted = count(763.4e6, 'WeightedAverageNumberOfDilutedSharesOutstanding');
    expect(perShareCount(count(-891.6e6), [weighted], checks(78e6, 0.1)).count).toBe(763.4e6);
    expect(perShareCount(count(0), [count(362e6, 'WeightedAverageNumberOfDilutedSharesOutstanding')], checks(786e6, 2.77))).toEqual({ count: null });
  });

  test('consistent counts and counts without EPS stay as shown', () => {
    expect(perShareCount(count(15.0e9), [], checks(112e9, 7.4)).count).toBe(15.0e9);
    expect(perShareCount(count(15.0e9), [], []).count).toBe(15.0e9);
    expect(perShareCount(undefined, [], [])).toEqual({ count: null });
  });
});

describe('stock splits (real SEC rows)', () => {
  const nvdaFiling = {
    '23': { accn: '0001045810-23-000017', fy: 2023, fp: 'FY', form: '10-K', filed: '2023-02-24' },
    '24': { accn: '0001045810-24-000029', fy: 2024, fp: 'FY', form: '10-K', filed: '2024-02-21' },
    '25': { accn: '0001045810-25-000023', fy: 2025, fp: 'FY', form: '10-K', filed: '2025-02-26' },
  };
  const fy23 = { start: '2022-01-31', end: '2023-01-29' };
  const fy24 = { start: '2023-01-30', end: '2024-01-28' };
  // NVDA split 10-for-1 in June 2024: the 2025 10-K restates FY2023 and FY2024 share counts.
  const nvda = {
    'us-gaap': {
      WeightedAverageNumberOfDilutedSharesOutstanding: {
        units: {
          shares: [
            { ...fy23, val: 2507000000, ...nvdaFiling['23'] },
            { ...fy23, val: 2507000000, ...nvdaFiling['24'] },
            { ...fy23, val: 25070000000, ...nvdaFiling['25'] },
            { ...fy24, val: 2494000000, ...nvdaFiling['24'] },
            { ...fy24, val: 24940000000, ...nvdaFiling['25'] },
          ],
        },
      },
      CommonStockSharesOutstanding: {
        units: {
          shares: [
            { end: '2023-01-29', val: 2466000000, ...nvdaFiling['23'] },
            { end: '2023-01-29', val: 2466000000, ...nvdaFiling['24'] },
            { end: '2024-01-28', val: 2464000000, ...nvdaFiling['24'] },
            { end: '2024-01-28', val: 24643000000, ...nvdaFiling['25'] },
          ],
        },
      },
      // FY2023 basic EPS only from the pre-split 10-Ks (the 2025 10-K row is left out on purpose).
      EarningsPerShareBasic: {
        units: {
          'USD/shares': [
            { ...fy23, val: 1.76, ...nvdaFiling['23'] },
            { ...fy23, val: 1.76, ...nvdaFiling['24'] },
            { ...fy24, val: 1.21, ...nvdaFiling['25'] },
          ],
        },
      },
    },
  };

  test('NVDA: pre-split share counts and EPS are restated in the newest share basis', () => {
    expect(byKey(extractMetric(nvda, ['CommonStockSharesOutstanding'], 'Y'))).toEqual({
      '2023-01-29': 24660000000,
      '2024-01-28': 24643000000,
    });
    const eps = extractMetric(nvda, ['EarningsPerShareBasic'], 'Y');
    expect(eps.find((row) => row._periodKey === '2023-01-29')?.val).toBeCloseTo(0.176, 6);
    expect(eps.find((row) => row._periodKey === '2023-01-29')?._splitFactor).toBe(10);
    expect(eps.find((row) => row._periodKey === '2024-01-28')?.val).toBe(1.21);
  });

  test('NNN: one inconsistent share count is not a split when the other counts agree', () => {
    const filing = (accn: string, filed: string, form = '10-Q') => ({ accn, filed, form, fy: 2012, fp: 'Q1' });
    const tenK = { accn: '0000750561-12-000004', filed: '2012-02-24', form: '10-K', fy: 2011, fp: 'FY' };
    const tenK13 = { accn: '0000750561-13-000004', filed: '2013-02-22', form: '10-K', fy: 2012, fp: 'FY' };
    const facts = {
      'us-gaap': {
        CommonStockSharesOutstanding: {
          units: {
            shares: [
              { end: '2011-12-31', val: 83613289, ...tenK },
              { end: '2011-12-31', val: 104754859, ...filing('0000750561-12-000010', '2012-05-04') },
              { end: '2011-12-31', val: 104754859, ...tenK13 },
            ],
          },
        },
        WeightedAverageNumberOfDilutedSharesOutstanding: {
          units: {
            shares: [
              { start: '2010-01-01', end: '2010-12-31', val: 82849362, ...tenK },
              { start: '2010-01-01', end: '2010-12-31', val: 82849362, ...tenK13 },
              { start: '2011-01-01', end: '2011-12-31', val: 88837057, ...tenK },
              { start: '2011-01-01', end: '2011-12-31', val: 88837057, ...tenK13 },
              // Reported only by the 2012 10-K: must keep its value.
              { start: '2009-01-01', end: '2009-12-31', val: 77000000, ...tenK },
            ],
          },
        },
      },
    };
    const rows = extractMetric(facts, ['WeightedAverageNumberOfDilutedSharesOutstanding'], 'Y');
    expect(byKey(rows)).toEqual({ '2009-12-31': 77000000, '2010-12-31': 82849362, '2011-12-31': 88837057 });
    expect(rows.every((row) => row._splitFactor === undefined)).toBe(true);
  });

  test('a share count tagged in thousands is not taken for a 1000-for-1 split', () => {
    const tenK = (accn: string, filed: string) => ({ accn, filed, form: '10-K', fy: 2010, fp: 'FY' });
    const facts = usGaap(
      'WeightedAverageNumberOfDilutedSharesOutstanding',
      [
        { start: '2009-01-01', end: '2009-12-31', val: 5900, ...tenK('a-10', '2010-02-25') },
        { start: '2009-01-01', end: '2009-12-31', val: 5900000000, ...tenK('a-11', '2011-02-25') },
        { start: '2008-01-01', end: '2008-12-31', val: 5800, ...tenK('a-10', '2010-02-25') },
        { start: '2008-01-01', end: '2008-12-31', val: 5800000000, ...tenK('a-11', '2011-02-25') },
        { start: '2007-01-01', end: '2007-12-31', val: 5700, ...tenK('a-10', '2010-02-25') },
      ],
      'shares',
    );
    const rows = extractMetric(facts, ['WeightedAverageNumberOfDilutedSharesOutstanding'], 'Y');
    expect(rows.find((row) => row._periodKey === '2007-12-31')?.val).toBe(5700);
    expect(rows.every((row) => row._splitFactor === undefined)).toBe(true);
  });
});

describe('rules on top of the concept order, each a no-op without its part (cache refresh P3-1)', () => {
  const fact = (periodKey: string, val: number, concept: string, extra: Record<string, unknown> = {}) =>
    ({ _periodKey: periodKey, _periodLabel: periodKey, _fiscal: null, _derived: false, _taxonomy: 'us-gaap', _concept: concept, _secUnit: 'USD', _currency: 'USD', val, ...extra }) as any;

  test('net income: ProfitLoss minus minority interest replaces "available to common" and a bare ProfitLoss (F3)', () => {
    const netIncome = [
      fact('2024-12-31', 2364, 'NetIncomeLossAvailableToCommonStockholdersBasic'),
      fact('2025-12-31', 4357, 'ProfitLoss'),
      fact('2023-12-31', 4696, 'NetIncomeLoss'),
      fact('2022-12-31', 900, 'NetIncomeLossAvailableToCommonStockholdersBasic'),
    ];
    const profitLoss = [fact('2024-12-31', 3078, 'ProfitLoss', { accn: 'pl' }), fact('2025-12-31', 4357, 'ProfitLoss'), fact('2023-12-31', 4700, 'ProfitLoss'), fact('2022-12-31', 1000, 'ProfitLoss')];
    const minority = [fact('2024-12-31', 22, 'NetIncomeLossAttributableToNoncontrollingInterest'), fact('2025-12-31', 3373, 'NetIncomeLossAttributableToNoncontrollingInterest'), fact('2023-12-31', 4, 'NetIncomeLossAttributableToNoncontrollingInterest')];
    const out = withParentNetIncome(netIncome, profitLoss, minority);
    expect(out[0]).toMatchObject({ val: 3056, _concept: 'ProfitLoss - NetIncomeLossAttributableToNoncontrollingInterest', _derived: true, accn: 'pl' });
    expect(out[1].val).toBe(984);
    expect(out[2]).toBe(netIncome[2]); // NetIncomeLoss is attributable to the parent as tagged
    expect(out[3]).toBe(netIncome[3]); // no minority interest tag: unchanged
    expect(withParentNetIncome(netIncome, profitLoss, [])).toEqual(netIncome);
    // FCX FY2017: the newest 10-K flips the minority interest sign; parent >= common picks 2,095 - 278
    const fcx = [fact('2017-12-31', 1817, 'NetIncomeLossAvailableToCommonStockholdersBasic')];
    expect(withParentNetIncome(fcx, [fact('2017-12-31', 2095, 'ProfitLoss')], [fact('2017-12-31', -278, 'NetIncomeLossAttributableToNoncontrollingInterest')])[0].val).toBe(1817);
    // neither candidate reaches "available to common": the tags do not fit together, the row stays
    expect(withParentNetIncome(fcx, [fact('2017-12-31', 1700, 'ProfitLoss')], [fact('2017-12-31', 50, 'NetIncomeLossAttributableToNoncontrollingInterest')])[0]).toBe(fcx[0]);
    // a minority interest in another currency does not count
    expect(withParentNetIncome(netIncome, profitLoss, [{ ...minority[0], _currency: 'EUR' }])[0]).toBe(netIncome[0]);
  });

  test('bank revenue: net interest + noninterest income where revenue is missing or a smaller non-total (F2)', () => {
    const totals = ['Revenues', 'RevenuesNetOfInterestExpense', 'Revenue'];
    const revenue = [
      fact('2025-12-31', 141, 'RevenueFromContractWithCustomerExcludingAssessedTax'),
      fact('2024-12-31', 50000, 'Revenues'),
      fact('2023-12-31', 9000, 'RevenueFromContractWithCustomerExcludingAssessedTax'),
    ];
    const nii = [fact('2025-12-31', 380, 'InterestIncomeExpenseNet'), fact('2024-12-31', 30000, 'InterestIncomeExpenseNet'), fact('2023-12-31', 300, 'InterestIncomeExpenseNet'), fact('2022-12-31', 280, 'InterestIncomeExpenseNet')];
    const nonii = [fact('2025-12-31', 120, 'NoninterestIncome'), fact('2024-12-31', 25000, 'NoninterestIncome'), fact('2023-12-31', 100, 'NoninterestIncome'), fact('2022-12-31', 90, 'NoninterestIncome')];
    const out = new Map(withBankRevenue(revenue, nii, nonii, totals).map((row) => [row._periodKey, row]));
    expect(out.get('2025-12-31')).toMatchObject({ val: 500, _concept: 'InterestIncomeExpenseNet + NoninterestIncome', _derived: true });
    expect(out.get('2024-12-31')).toBe(revenue[1]); // a reported total is never replaced
    expect(out.get('2023-12-31')).toBe(revenue[2]); // a larger revenue stays (an industrial with interest income)
    expect(out.get('2022-12-31')?.val).toBe(370); // missing revenue is filled
    // one part alone (InterestIncomeExpenseNet without NoninterestIncome) changes nothing
    expect(withBankRevenue(revenue, nii, [], totals)).toEqual(revenue);
    expect(withBankRevenue([], nii, [], totals)).toEqual([]);
  });

  test('D&A: Depreciation plus AmortizationOfIntangibleAssets when only the parts are tagged (F13)', () => {
    const depreciation = [fact('2025-12-27', 521, 'Depreciation'), fact('2024-12-28', 3000, 'DepreciationDepletionAndAmortization'), fact('2023-12-30', 500, 'Depreciation')];
    const amortization = [fact('2025-12-27', 2400, 'AmortizationOfIntangibleAssets'), fact('2024-12-28', 2300, 'AmortizationOfIntangibleAssets')];
    const out = withAmortization(depreciation, amortization);
    expect(out[0]).toMatchObject({ val: 2921, _concept: 'Depreciation + AmortizationOfIntangibleAssets', _derived: true });
    expect(out[1]).toBe(depreciation[1]); // a D&A tag already holds the amortization
    expect(out[2]).toBe(depreciation[2]);
    expect(withAmortization(depreciation, [])).toEqual(depreciation);
  });

  test('absolute: a negative payment is taken as its amount before year-to-date differences', () => {
    const row = (start: string, end: string, val: number, form: string, filed: string, fp: string) => ({ start, end, val, form, filed, fy: 2010, fp, accn: `${form}-${filed}` });
    const facts = {
      'us-gaap': {
        PaymentsToAcquirePropertyPlantAndEquipment: {
          units: {
            USD: [
              row('2010-01-01', '2010-03-31', 100, '10-Q', '2010-05-01', 'Q1'),
              row('2010-01-01', '2010-06-30', 250, '10-Q', '2010-08-01', 'Q2'),
              row('2010-01-01', '2010-09-30', -400, '10-Q', '2010-11-01', 'Q3'),
              row('2010-01-01', '2010-12-31', -560, '10-K', '2011-02-01', 'FY'),
            ],
          },
        },
      },
    };
    const keys = ['PaymentsToAcquirePropertyPlantAndEquipment'];
    const value = (rows: any[], key: string) => rows.find((r) => r._periodKey === key)?.val;
    const signed = extractMetric(facts, keys, 'Q');
    const absolute = extractMetric(facts, keys, 'Q', {}, { absolute: true });
    expect(value(signed, '2010-09-30')).toBe(-650);
    expect(value(absolute, '2010-09-30')).toBe(150);
    expect(value(absolute, '2010-12-31|FY')).toBe(560);
    expect(value(extractMetric(facts, keys, 'Y', {}, { absolute: true }), '2010-12-31')).toBe(560);
  });
});

describe('sign consensus of one fact across filings', () => {
  test('FCX FY2014 minority interest: 523 in two 10-Ks, -523 in the newest, so 523', () => {
    const units = (vals: number[]) => ({
      'us-gaap': { NetIncomeLossAttributableToNoncontrollingInterest: { units: { USD: vals.map((val, i) => ({ start: '2014-01-01', end: '2014-12-31', val, form: '10-K', filed: `201${5 + i}-02-27`, accn: `a${i}`, fy: 2015 + i, fp: 'FY' })) } } },
    });
    const row = (val: number) => ({ _periodKey: '2014-12-31', _periodLabel: '2014', _fiscal: null, _derived: false, _taxonomy: 'us-gaap', _concept: 'NetIncomeLossAttributableToNoncontrollingInterest', _secUnit: 'USD', _currency: 'USD', start: '2014-01-01', end: '2014-12-31', val }) as any;
    expect(withSignConsensus([row(-523)], units([523, 523, -523]))[0].val).toBe(523);
    expect(withSignConsensus([row(-73)], units([-73, -73, -73]))[0].val).toBe(-73);
    expect(withSignConsensus([row(-5)], units([5, -5]))[0].val).toBe(-5); // a tie keeps the newest filing
    expect(withSignConsensus([{ ...row(-523), _derived: true }], units([523, 523, -523]))[0].val).toBe(-523);
  });
});

describe('a later filing that tags a quarter with the amount of another one', () => {
  const row = (start: string, end: string, val: number, filed: string, form = '10-Q') => ({ start, end, val, form, filed, accn: `a-${filed}`, fy: 2022, fp: 'Q3' });
  const quarters = (rows: object[]) => byKey(extractMetric(usGaap('NetIncomeLoss', rows), ['NetIncomeLoss'], 'Q'));
  // LPX NetIncomeLoss, $M
  const lpx = [
    row('2022-01-01', '2022-06-30', 868, '2022-08-09'),
    row('2022-07-01', '2022-09-30', 226, '2022-11-03'),
    row('2022-01-01', '2022-09-30', 1094, '2022-11-03'),
    row('2023-01-01', '2023-03-31', 21, '2023-05-03'),
    row('2022-07-01', '2022-09-30', 226, '2023-11-01'),
  ];

  test('LPX 2022 Q3 keeps 226, not the 21 of 2023 Q1 in the 10-Q of May 2024', () => {
    const wrong = [row('2022-07-01', '2022-09-30', 21, '2024-05-08'), row('2023-01-01', '2023-03-31', 21, '2024-05-08')];
    expect(quarters([...lpx, ...wrong])).toMatchObject({ '2022-09-30': 226, '2023-03-31': 21 });
  });

  test('the amount of the same quarter a year later in another filing is dropped too', () => {
    const next = row('2023-07-01', '2023-09-30', 118, '2023-11-01');
    expect(quarters([...lpx, next, row('2022-07-01', '2022-09-30', 118, '2025-02-20', '10-K')])['2022-09-30']).toBe(226);
  });

  test('a real restatement stays: the amount is of no other quarter', () => {
    expect(quarters([...lpx, row('2022-07-01', '2022-09-30', 200, '2024-05-08')])['2022-09-30']).toBe(200);
  });

  test('a real restatement that equals another quarter by chance stays: the totals follow it', () => {
    const restated = [
      row('2022-07-01', '2022-09-30', 21, '2024-05-08'),
      row('2023-01-01', '2023-03-31', 21, '2024-05-08'),
      row('2022-01-01', '2022-09-30', 889, '2024-05-08'),
    ];
    expect(quarters([...lpx, ...restated])['2022-09-30']).toBe(21);
  });

  test('AWI 2015 Q2: a filing that restates the half year too keeps its quarter, equal to the next year or not', () => {
    const awi = [
      row('2015-01-01', '2015-03-31', 129.5, '2015-04-30'),
      row('2015-01-01', '2015-06-30', 287.4, '2015-07-30'),
      row('2015-04-01', '2015-06-30', 157.9, '2015-07-30'),
      row('2015-01-01', '2015-06-30', 180.6, '2016-07-29'),
      row('2015-04-01', '2015-06-30', 91.5, '2016-07-29'),
      row('2016-04-01', '2016-06-30', 91.5, '2016-07-29'),
    ];
    expect(quarters(awi)['2015-06-30']).toBe(91.5);
  });

  test('without year-to-date totals nothing proves the first amount, so the newest filing wins', () => {
    const wrong = [row('2022-07-01', '2022-09-30', 21, '2024-05-08'), row('2023-01-01', '2023-03-31', 21, '2024-05-08')];
    expect(quarters([...lpx.filter((r) => r.start !== '2022-01-01'), ...wrong])['2022-09-30']).toBe(21);
  });
});

describe('one period dated a day or two apart by two filings', () => {
  const row = (start: string, end: string, val: number, filed: string, form = '10-K') => ({ start, end, val, form, filed, accn: `a-${filed}`, fy: Number(filed.slice(0, 4)) - 1, fp: form === '10-K' ? 'FY' : 'Q2' });
  // DPZ Revenues, $M: the 10-K for 2024 dates fiscal 2022 from 2022-01-01 to 2022-12-31
  const dpz = [
    row('2022-01-03', '2023-01-01', 4537, '2023-02-23'),
    row('2022-01-03', '2023-01-01', 4537, '2024-02-26'),
    row('2022-01-01', '2022-12-31', 4537, '2025-02-24'),
    row('2023-01-02', '2023-12-31', 4479, '2024-02-26'),
    row('2023-01-01', '2023-12-31', 4479, '2025-02-24'),
  ];

  test('DPZ fiscal 2022 is one year next to 2023, with one start', () => {
    const facts = normalizeFacts(usGaap('Revenues', dpz));
    expect(byKey(extractMetric(facts, ['Revenues'], 'Y'))).toEqual({ '2023-01-01': 4537, '2023-12-31': 4479 });
    expect(facts['us-gaap'].Revenues.units.USD.map((r: any) => `${r.start} ${r.end}`)).toEqual([
      ...Array(3).fill('2022-01-03 2023-01-01'),
      ...Array(2).fill('2023-01-02 2023-12-31'),
    ]);
  });

  test('the rows given stay as they were, and a second call returns the same object', () => {
    const facts = usGaap('Revenues', dpz);
    const once = normalizeFacts(facts);
    expect(once).not.toBe(facts);
    expect((facts['us-gaap'].Revenues.units.USD[2] as any).end).toBe('2022-12-31');
    expect(normalizeFacts(facts)).toBe(once);
    expect(normalizeFacts(once)).toBe(once);
  });

  test('EXEL: year-to-date totals that start the day after a replaced end still give their quarter', () => {
    const facts = usGaap('Revenues', [
      row('2016-01-01', '2016-12-31', 191, '2017-02-27'),
      row('2016-01-01', '2016-12-31', 191, '2017-02-28'),
      row('2016-01-02', '2016-12-30', 191, '2018-02-26'),
      row('2017-01-01', '2017-06-30', 180, '2017-08-02', '10-Q'),
      row('2016-12-31', '2017-09-29', 332, '2018-11-01', '10-Q'),
    ]);
    expect(byKey(extractMetric(facts, ['Revenues'], 'Q'))['2017-09-29']).toBe(152);
  });

  test('close dates without a period of the same length on both stay apart', () => {
    const facts = usGaap('Revenues', [row('2022-01-01', '2022-12-31', 100, '2023-02-01'), row('2022-10-03', '2023-01-01', 25, '2023-05-01', '10-Q')]);
    expect(normalizeFacts(facts)).toBe(facts);
  });

  test('a company without close dates gets the same object back', () => {
    const facts = usGaap('Revenues', [row('2022-01-01', '2022-12-31', 100, '2023-02-01'), row('2023-01-01', '2023-12-31', 110, '2024-02-01')]);
    expect(normalizeFacts(facts)).toBe(facts);
    const aapl = loadFixture('AAPL');
    if (aapl) expect(normalizeFacts(aapl)).toBe(aapl.facts);
  });

  test('DPZ and EXEL cache: every fiscal year is one column', () => {
    for (const ticker of ['DPZ', 'EXEL']) {
      const doc = loadFixture(ticker);
      if (!doc) continue;
      const rows = extractMetric(doc, ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'NetIncomeLoss'], 'Y');
      const labels = rows.map((r) => r._periodLabel);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });
});
