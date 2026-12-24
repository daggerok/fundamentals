/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { extractRows } from './concepts';
import type { DataMode } from './data-utils';
import { withOneRevenueLine } from './revenue-lines';

// Revenue is one line in every period (fix queue FU-16). Hand-made rows test the rules, the cached SEC facts in
// data/fundamentals the evidence cases (millions of USD).

const TOTAL = 'Revenues';
const NET = 'RevenueFromContractWithCustomerExcludingAssessedTax';
const GROSS = 'RevenueFromContractWithCustomerIncludingAssessedTax';

const year = (y: number, filed: number, val: number) => ({ form: '10-K', filed: `${filed}-02-20`, accn: `k-${filed}`, start: `${y}-01-01`, end: `${y}-12-31`, val });
const usGaap = (tags: Record<string, object[]>) => ({ 'us-gaap': Object.fromEntries(Object.entries(tags).map(([tag, rows]) => [tag, { units: { USD: rows } }])) });
const revenue = (facts: any, mode: DataMode = 'Y', ticker?: string) =>
  Object.fromEntries(extractRows(facts, mode, { preferUsd: true }, ticker).revenue.map((row) => [row._periodKey, row]));

describe('two revenue tags swapped between filings', () => {
  // the 10-K of 2019 holds the total under the contract tag, the 10-K of 2020 the other way round
  const swapped = { [TOTAL]: [year(2018, 2019, 90), year(2018, 2020, 100)], [NET]: [year(2018, 2019, 100), year(2018, 2020, 90)] };

  test('the larger amount is the total in both filings', () => {
    const fixed = withOneRevenueLine(usGaap(swapped))['us-gaap'];
    expect(fixed[TOTAL].units.USD.map((row: any) => row.val)).toEqual([100, 100]);
    expect(fixed[NET].units.USD.map((row: any) => row.val)).toEqual([90, 90]);
  });

  test('also for another year of the swapped filing, and for a filing that repeats its pair', () => {
    const facts = usGaap({
      [TOTAL]: [...swapped[TOTAL], year(2017, 2019, 70), year(2017, 2018, 70), year(2016, 2018, 50)],
      [NET]: [...swapped[NET], year(2017, 2019, 80), year(2017, 2018, 80), year(2016, 2018, 60)],
    });
    expect(revenue(facts)['2017-12-31'].val).toBe(80);
    expect(revenue(facts)['2016-12-31'].val).toBe(60);
    expect(revenue(facts)['2016-12-31']._concept).toBe(NET);
  });

  test('a filer whose Revenues is always the smaller one is left alone: MA, net of rebates', () => {
    const facts = usGaap({ [TOTAL]: [year(2018, 2019, 90), year(2018, 2020, 90)], [NET]: [year(2018, 2019, 130), year(2018, 2020, 130)] });
    expect(withOneRevenueLine(facts)).toBe(facts);
    expect(revenue(facts)['2018-12-31'].val).toBe(90);
  });
});

describe('sales with excise taxes under an old sales tag', () => {
  const years = [2016, 2017, 2018];
  const both = {
    SalesRevenueNet: [year(2015, 2016, 290), ...years.map((y) => year(y, y + 1, 300))],
    [NET]: years.map((y) => year(y, 2020, 100)),
    [GROSS]: years.map((y) => year(y, 2020, 300)),
  };
  const parts = {
    GrossProfit: [year(2015, 2016, 60), ...years.map((y) => year(y, y + 1, 65))],
    CostOfGoodsSold: [year(2015, 2016, 38), ...years.map((y) => year(y, y + 1, 35))],
  };

  test('the old year is gross profit plus cost of revenue', () => {
    const cell = revenue(usGaap({ ...both, ...parts }))['2015-12-31'];
    expect(cell.val).toBe(98);
    expect(cell._concept).toBe('GrossProfit + CostOfGoodsSold');
  });

  test('a year without both parts is empty, not with excise taxes', () => {
    const facts = usGaap({ ...both, ...parts, SalesRevenueNet: [...both.SalesRevenueNet, year(2014, 2015, 280)] });
    expect(revenue(facts)['2014-12-31']).toBeUndefined();
    expect(revenue(facts)['2016-12-31'].val).toBe(100);
  });

  test('left alone when the parts do not add up to the net revenue, or the two taxed tags are one amount', () => {
    const other = usGaap({ ...both, ...parts, CostOfGoodsSold: parts.CostOfGoodsSold.map((row) => ({ ...row, val: 10 })) });
    expect(withOneRevenueLine(other)).toBe(other);
    const equal = usGaap({ ...both, ...parts, [NET]: both[GROSS] });
    expect(withOneRevenueLine(equal)).toBe(equal);
  });
});

describe('cache: one revenue line', () => {
  const cases: Array<[string, DataMode, Record<string, number>]> = [
    ['PM', 'Y', { '2012-12-31': 31377, '2015-12-31': 26794, '2016-12-31': 26685, '2025-12-31': 40648 }],
    ['PM', 'Q', { '2015-03-31': 6616, '2015-06-30': 6859, '2015-09-30': 6927, '2015-12-31': 6392 }],
    ['STZ', 'Y', { '2016-02-29': 6548, '2017-02-28': 7321 }],
    ['OXY', 'Y', { '2018-12-31': 17824, '2019-12-31': 20911 }],
    ['OXY', 'Q', { '2018-03-31': 3763, '2018-06-30': 4083, '2018-09-30': 5216, '2018-12-31': 4762 }],
    ['TRGP', 'Q', { '2018-03-31': 2456, '2018-06-30': 2444, '2018-09-30': 2986, '2018-12-31': 2598, '2019-09-30': 1903 }],
    ['MO', 'Y', { '2015-12-31': 25434, '2025-12-31': 23279 }], // with excise taxes in every year
  ];
  for (const [ticker, mode, expected] of cases) {
    test(`${ticker} ${mode}: ${JSON.stringify(expected)}`, () => {
      const path = `${import.meta.dir}/../data/fundamentals/${ticker}.json`;
      if (!existsSync(path)) return;
      const rows = revenue(JSON.parse(readFileSync(path, 'utf8')).facts, mode, ticker);
      expect(Object.fromEntries(Object.keys(expected).map((key) => [key, Math.round(rows[key]?.val / 1e6)]))).toEqual(expected);
    });
  }
});
