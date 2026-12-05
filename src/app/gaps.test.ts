import { describe, expect, test } from 'bun:test';
import { aliasUse, gapsReport, rowGaps } from './gaps';

const pts = (pairs: Array<[string, number | null]>) => pairs.map(([label, value]) => ({ label, value }));

describe('rowGaps', () => {
  test('a gap inside the range', () => {
    expect(rowGaps(pts([['2010', 1], ['2011', null], ['2012', null], ['2013', 4]]))).toEqual({ empty: false, interior: ['2011', '2012'], stopsAt: null, last: '2013' });
  });
  test('a row that stops before the last year', () => {
    expect(rowGaps(pts([['2010', 1], ['2011', 2], ['2012', null]]))).toEqual({ empty: false, interior: [], stopsAt: '2011', last: '2012' });
  });
  test('an empty row', () => {
    expect(rowGaps(pts([['2010', null], ['2011', null]]))).toMatchObject({ empty: true, interior: [], stopsAt: null });
  });
  test('leading empties are no gap', () => {
    expect(rowGaps(pts([['2010', null], ['2011', 5]]))).toMatchObject({ interior: [], stopsAt: null });
  });
  test('an nm cell counts as present; an odd label is ignored', () => {
    const points = [{ label: '2013', value: 1 }, { label: '2014-03-31', value: null }, { label: '2014', value: null, nm: 'n/m' }, { label: '2015', value: 2 }];
    expect(rowGaps(points).interior).toEqual([]);
    expect(rowGaps([{ label: '2013', value: 1 }, { label: '2014-03-31', value: null }, { label: '2014', value: 2 }]).interior).toEqual([]);
  });
});

describe('aliasUse', () => {
  test('listed, proven and ignored concepts', () => {
    const rows = ['Revenues', 'RegulatedAndUnregulatedOperatingRevenue', 'RegulatedAndUnregulatedOperatingRevenue', 'TotalRevenueTest', 'InterestIncomeExpenseNet + NoninterestIncome'].map((_concept, i) => ({
      _periodKey: String(2010 + i),
      _concept,
    }));
    expect(aliasUse('revenue', rows)).toEqual([
      { concept: 'RegulatedAndUnregulatedOperatingRevenue', kind: 'listed', periods: 2 },
      { concept: 'TotalRevenueTest', kind: 'proven', periods: 1 },
    ]);
  });
});

describe('gapsReport', () => {
  const usd = (rows: any[]) => ({ units: { USD: rows } });
  const k = (accn: string, filed: string, y: number, val: number) => ({ accn, filed, form: '10-K', start: `${y}-01-01`, end: `${y}-12-31`, val, fy: y, fp: 'FY' });
  const facts = () => ({
    'us-gaap': {
      Revenues: usd([k('k12', '2013-02-20', 2011, 15341), k('k12', '2013-02-20', 2012, 14256)]),
      RegulatedAndUnregulatedOperatingRevenue: usd([k('k13', '2014-02-20', 2013, 15136), k('k18', '2019-02-20', 2018, 16727)]),
      NetIncomeLoss: usd([2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018].map((y) => k(`n${y}`, `${y + 1}-02-20`, y, 100 + y))),
    },
  });
  const report = gapsReport([{ ticker: 'TEST', sic: 4911, facts: facts() }]);

  test('interior gaps and aliases in use', () => {
    expect(report).toContain('| TEST | revenue | 2014, 2015, 2016, 2017 |');
    expect(report).toContain('| TEST | revenue | RegulatedAndUnregulatedOperatingRevenue | listed | 2 |');
  });
  test('is deterministic', () => {
    expect(gapsReport([{ ticker: 'TEST', sic: 4911, facts: facts() }])).toBe(report);
  });
});
