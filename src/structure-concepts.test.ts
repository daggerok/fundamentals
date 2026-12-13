import { describe, expect, test } from 'bun:test';
import { KEPT_CONCEPTS } from './concepts';
import { extractMetric, isStructureConcept } from './data-utils';

const usd = (rows: any[]) => ({ units: { USD: rows } });
const shares = (rows: any[]) => ({ units: { shares: rows } });
const cells = (rows: any[]) => rows.map((row) => [row._periodKey, row.val]).sort();

describe('the structure of a filing comes from the kept concepts only (concept gaps plan, amendment 1)', () => {
  test('isStructureConcept: a concept of KEPT_CONCEPTS, nothing else', () => {
    expect(KEPT_CONCEPTS.filter((concept) => !/(dividend|distribution)/i.test(concept)).every(isStructureConcept)).toBe(true);
    expect(isStructureConcept('Assets')).toBe(true);
    expect(isStructureConcept('RegulatedAndUnregulatedOperatingRevenue')).toBe(true);
    expect(isStructureConcept('PaymentsOfDividends')).toBe(false);
    expect(isStructureConcept('CommonStockDividendsPerShareDeclared')).toBe(false);
    expect(isStructureConcept('InvestmentCompanyDividendDistribution')).toBe(false);
    expect(isStructureConcept('DividendsCommonStock')).toBe(false);
    expect(isStructureConcept('StockRepurchasedDuringPeriodValue')).toBe(false);
  });

  test('HL shape: a dividend declared after the quarter does not move the 10-Q period', () => {
    const q = { accn: 'q2', form: '10-Q', filed: '2013-08-08', fy: 2013, fp: 'Q2' };
    const facts = {
      'us-gaap': {
        Assets: usd([
          { ...q, end: '2012-12-31', val: 2000 },
          { ...q, end: '2013-06-30', val: 2200 },
        ]),
        Revenues: usd([{ ...q, start: '2013-04-01', end: '2013-06-30', val: 85 }]),
        DividendsCommonStock: usd([{ ...q, start: '2013-08-01', end: '2013-08-06', val: 9 }]),
      },
    };
    const out = extractMetric(facts, ['Assets'], 'Q');
    expect(cells(out)).toEqual([['2013-06-30', 2200]]);
    expect(out[0]._fiscal).toEqual({ fy: 2013, fp: 'Q2' });
  });

  test('IDCC shape: an old year of a candidate concept does not open that year end in a later 10-K', () => {
    const k10 = { accn: 'k10', form: '10-K', filed: '2011-02-28', fy: 2010, fp: 'FY' };
    const k13 = { accn: 'k13', form: '10-K', filed: '2014-02-24', fy: 2013, fp: 'FY' };
    const facts = {
      'us-gaap': {
        Revenues: usd([
          { ...k10, start: '2010-01-01', end: '2010-12-31', val: 200 },
          { ...k13, start: '2012-01-01', end: '2012-12-31', val: 280 },
          { ...k13, start: '2013-01-01', end: '2013-12-31', val: 300 },
        ]),
        Assets: usd([
          { ...k10, end: '2010-12-31', val: 500 },
          { ...k13, end: '2010-12-31', val: 555 },
          { ...k13, end: '2012-12-31', val: 800 },
          { ...k13, end: '2013-12-31', val: 900 },
        ]),
        StockRepurchasedDuringPeriodValue: usd([{ ...k13, start: '2010-01-01', end: '2010-12-31', val: 25 }]),
      },
    };
    expect(cells(extractMetric(facts, ['Assets'], 'Y'))).toEqual([
      ['2010-12-31', 500],
      ['2012-12-31', 800],
      ['2013-12-31', 900],
    ]);
  });

  test('IDR shape: share counts of candidate concepts do not vote for a split', () => {
    const k12 = { accn: 'k12', form: '10-K', filed: '2013-03-01', fy: 2012, fp: 'FY' };
    const k13 = { accn: 'k13', form: '10-K', filed: '2014-03-01', fy: 2013, fp: 'FY' };
    const year = (y: number) => ({ start: `${y}-01-01`, end: `${y}-12-31` });
    const facts = {
      'us-gaap': {
        WeightedAverageNumberOfDilutedSharesOutstanding: shares([
          { ...k12, ...year(2011), val: 900 },
          { ...k12, ...year(2012), val: 1000 },
          { ...k13, ...year(2012), val: 1000 },
          { ...k13, ...year(2013), val: 1100 },
        ]),
        CommonStockSharesIssued: shares([
          { ...k12, end: '2012-12-31', val: 800 },
          { ...k13, end: '2012-12-31', val: 1000 },
        ]),
        WeightedAverageNumberOfSharesIssuedBasic: shares([
          { ...k12, ...year(2012), val: 400 },
          { ...k13, ...year(2012), val: 500 },
        ]),
      },
    };
    expect(cells(extractMetric(facts, ['WeightedAverageNumberOfDilutedSharesOutstanding'], 'Y'))).toEqual([
      ['2011-12-31', 900],
      ['2012-12-31', 1000],
      ['2013-12-31', 1100],
    ]);
  });
});
