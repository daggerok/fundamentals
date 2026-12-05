/// <reference types="bun" />
/// <reference types="node" />
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { filingUrl, filingsOf, fiscalYearEnd, newestFiling, provenanceOf } from './provenance';

describe('provenance of a cell (F16)', () => {
  test('a reported row: concept, form, filed date, accession and period', () => {
    const row = {
      _concept: 'RevenueFromContractWithCustomerExcludingAssessedTax',
      _derived: false,
      form: '10-K',
      filed: '2026-10-31',
      accn: '0000320193-26-000123',
      start: '2025-09-28',
      end: '2026-09-26',
      val: 478834000000,
    };
    expect(provenanceOf(row)).toEqual({
      concept: 'RevenueFromContractWithCustomerExcludingAssessedTax',
      derived: false,
      form: '10-K',
      filed: '2026-10-31',
      accn: '0000320193-26-000123',
      start: '2025-09-28',
      end: '2026-09-26',
    });
    expect(filingsOf(provenanceOf(row))).toEqual(['0000320193-26-000123']);
  });

  test('a derived Q4 lists the filings it is built from, each once; a rule over concepts is derived too', () => {
    const q4 = {
      _concept: 'NetIncomeLoss',
      _derived: true,
      accn: 'k-26',
      end: '2026-09-26',
      _derivedFrom: { fy: { start: '2025-09-28', end: '2026-09-26', accn: 'k-26' }, minus: { start: '2025-09-28', end: '2026-06-27', accn: 'q-26' } },
    };
    const p = provenanceOf(q4)!;
    expect(p.derived).toBe(true);
    expect(p.from).toEqual([
      { accn: 'k-26', start: '2025-09-28', end: '2026-09-26' },
      { accn: 'q-26', start: '2025-09-28', end: '2026-06-27' },
    ]);
    expect(filingsOf(p)).toEqual(['k-26', 'q-26']);
    expect(provenanceOf({ _concept: 'Revenues - CostOfRevenue', accn: 'a' })!.derived).toBe(true);
  });

  test('no row, no provenance', () => {
    expect(provenanceOf(undefined)).toBeUndefined();
    expect(provenanceOf({ val: 1 })).toBeUndefined();
    expect(filingsOf(undefined)).toEqual([]);
  });

  test('the filing folder on sec.gov: CIK without leading zeros, accession without dashes', () => {
    expect(filingUrl('0000320193', '0000320193-26-000123')).toBe('https://www.sec.gov/Archives/edgar/data/320193/000032019326000123/');
    expect(filingUrl(19617, '0000019617-26-000010')).toBe('https://www.sec.gov/Archives/edgar/data/19617/000001961726000010/');
  });
});

describe('fiscal year end of the company header (U4)', () => {
  test('the newest end of a full-year fact of an annual report', () => {
    const facts = {
      'us-gaap': {
        Revenues: {
          units: {
            USD: [
              { start: '2024-09-29', end: '2025-09-27', form: '10-K', val: 1 },
              { start: '2025-09-28', end: '2026-09-26', form: '10-K', val: 1 },
              // a quarter and a 10-Q year to date are not a fiscal year
              { start: '2026-06-28', end: '2026-12-26', form: '10-Q', val: 1 },
            ],
          },
        },
      },
    };
    expect(fiscalYearEnd(facts)).toBe('2026-09-26');
    expect(fiscalYearEnd({ 'ifrs-full': { Revenue: { units: { EUR: [{ start: '2025-01-01', end: '2025-12-31', form: '20-F' }] } } } })).toBe('2025-12-31');
    expect(fiscalYearEnd({ 'us-gaap': {} })).toBeNull();
    expect(fiscalYearEnd(null)).toBeNull();
  });

  test('AAPL in the cache: a September year end', () => {
    const url = new URL('../../data/fundamentals/AAPL.json', import.meta.url);
    if (!existsSync(url)) return;
    expect(fiscalYearEnd(JSON.parse(readFileSync(url, 'utf8')).facts)?.slice(5, 7)).toBe('09');
  });
});

test('newestFiling: the latest filing date of any fact and its form, the date of the data', () => {
  const facts = {
    'us-gaap': {
      Revenues: { units: { USD: [{ filed: '2025-10-31', form: '10-K' }, { filed: '2026-01-30', form: '10-Q' }] } },
      Assets: { units: { USD: [{ filed: '2025-08-01', form: '10-Q' }] } },
    },
    dei: { EntityCommonStockSharesOutstanding: { units: { shares: [{ filed: '2026-01-29', form: '10-Q' }, { form: '10-Q' }] } } },
  };
  expect(newestFiling(facts)).toEqual({ filed: '2026-01-30', form: '10-Q' });
  expect(newestFiling({ dei: { X: { units: { USD: [{ filed: '2026-02-01', form: '10-K', end: '2025-12-31' }] } } } })).toEqual({ filed: '2026-02-01', form: '10-K', end: '2025-12-31' });
  // a filing's older comparative rows do not set its period end: the latest end among its rows does
  expect(newestFiling({ a: { X: { units: { USD: [{ filed: '2026-02-01', form: '10-K', end: '2024-12-31' }, { filed: '2026-02-01', form: '10-K', end: '2025-12-31' }, { filed: '2026-02-01', form: '10-K', end: '2023-12-31' }] } } } })).toEqual({ filed: '2026-02-01', form: '10-K', end: '2025-12-31' });
  expect(newestFiling({ 'us-gaap': {} })).toBeNull();
  expect(newestFiling(null)).toBeNull();
});
