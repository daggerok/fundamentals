import { describe, expect, test } from 'bun:test';
import { extractExtras, extractRows, KEPT_CONCEPTS } from './concepts';
import { fillGaps, provenAliases } from './data-utils';

// Listed and proven aliases fill the gaps of a row (concept gaps plan, Steps 6-8)

const f = (accn: string, filed: string, form: string, start: string, end: string, val: number) => ({
  accn,
  filed,
  form,
  start,
  end,
  val,
  fy: Number(end.slice(0, 4)),
  fp: form === '10-Q' ? 'Q1' : 'FY',
});
const Y = (y: number) => [`${y}-01-01`, `${y}-12-31`] as const;
const Q1 = (y: number) => [`${y}-01-01`, `${y}-03-31`] as const;
const usd = (rows: any[]) => ({ units: { USD: rows } });

/** the fixture of src/fetcher-aliases.test.ts, fresh on every call */
function base(): any {
  return {
    'us-gaap': {
      Revenues: usd([
        f('k10', '2011-02-01', '10-K', ...Y(2008), 100),
        f('k10', '2011-02-01', '10-K', ...Y(2009), 110),
        f('k10', '2011-02-01', '10-K', ...Y(2010), 120),
        f('q10', '2010-05-01', '10-Q', ...Q1(2010), 28),
      ]),
      TotalRevenueTest: usd([
        f('k11', '2012-02-01', '10-K', ...Y(2009), 110),
        f('k11', '2012-02-01', '10-K', ...Y(2010), 120),
        f('k11', '2012-02-01', '10-K', ...Y(2011), 130),
        f('q11', '2011-05-01', '10-Q', ...Q1(2010), 28),
        f('q11', '2011-05-01', '10-Q', ...Q1(2011), 31),
      ]),
      PartRevenueTest: usd([f('k11', '2012-02-01', '10-K', ...Y(2009), 110), f('k11', '2012-02-01', '10-K', ...Y(2010), 120)]),
      UnrelatedTest: usd([f('k11', '2012-02-01', '10-K', ...Y(2011), 7)]),
    },
  };
}

const KEPT = new Set(KEPT_CONCEPTS);
const proven = (facts: any, exclude: ReadonlySet<string> = new Set(['Revenues'])) => provenAliases(facts, ['Revenues'], exclude);

describe('provenAliases', () => {
  test('three agreeing period ends prove the alias', () => {
    expect(proven(base())).toEqual(['TotalRevenueTest']);
  });

  test('two are not enough', () => {
    const facts = base();
    facts['us-gaap'].TotalRevenueTest.units.USD = facts['us-gaap'].TotalRevenueTest.units.USD.filter((row: any) => row.form !== '10-Q');
    expect(proven(facts)).toEqual([]);
  });

  test('a different value in the same filing disproves it', () => {
    const facts = base();
    facts['us-gaap'].PartRevenueTest.units.USD.push(
      f('k10', '2011-02-01', '10-K', ...Y(2008), 100),
      f('k10', '2011-02-01', '10-K', ...Y(2009), 110),
      f('k10', '2011-02-01', '10-K', ...Y(2010), 115),
      f('q10', '2010-05-01', '10-Q', ...Q1(2010), 28),
    );
    expect(proven(facts)).not.toContain('PartRevenueTest');
  });

  test('a different value in another filing does not', () => {
    const facts = base();
    facts['us-gaap'].TotalRevenueTest.units.USD.push(f('k12', '2013-02-01', '10-K', ...Y(2010), 118));
    expect(proven(facts)).toEqual(['TotalRevenueTest']);
  });

  test('zeros prove nothing', () => {
    const facts = base();
    for (const concept of ['Revenues', 'TotalRevenueTest']) {
      for (const row of facts['us-gaap'][concept].units.USD) if ([110, 120, 28].includes(row.val)) row.val = 0;
    }
    expect(proven(facts)).toEqual([]);
  });

  test('a concept in exclude is no candidate', () => {
    expect(proven(base(), new Set(['Revenues', 'TotalRevenueTest']))).toEqual([]);
  });

  test('facts of a form outside the kept ones are ignored', () => {
    const facts = base();
    for (const row of facts['us-gaap'].TotalRevenueTest.units.USD) if (row.accn === 'q11') row.form = '8-K';
    expect(proven(facts)).toEqual([]);
  });

  test('more agreeing ends first', () => {
    const facts = base();
    facts['us-gaap'].OtherTotalTest = usd([
      f('k11b', '2012-03-01', '10-K', ...Y(2008), 100),
      f('k11b', '2012-03-01', '10-K', ...Y(2009), 110),
      f('k11b', '2012-03-01', '10-K', ...Y(2010), 120),
      f('q11b', '2011-06-01', '10-Q', ...Q1(2010), 28),
    ]);
    expect(proven(facts)).toEqual(['OtherTotalTest', 'TotalRevenueTest']);
  });
});

describe('fillGaps', () => {
  const r = (key: string, concept: string, val: number, currency = 'USD') => ({ _periodKey: key, _concept: concept, _currency: currency, val }) as any;
  const view = (rows: any[]) => rows.map((row) => [row._periodKey, row._concept, row.val]);

  test('a fill row only for a period the first rows leave empty', () => {
    expect(view(fillGaps([r('2011', 'A', 1)], [r('2011', 'B', 9), r('2012', 'B', 2)]))).toEqual([
      ['2011', 'A', 1],
      ['2012', 'B', 2],
    ]);
  });

  test('a weak concept is replaced', () => {
    expect(view(fillGaps([r('2011', 'W', 1), r('2012', 'W', 5)], [r('2011', 'B', 9)], ['W']))).toEqual([
      ['2012', 'W', 5],
      ['2011', 'B', 9],
    ]);
  });

  test('a fill row in another currency is left out', () => {
    expect(view(fillGaps([r('2011', 'A', 1)], [r('2012', 'B', 2, 'EUR')]))).toEqual([['2011', 'A', 1]]);
  });

  test('first empty: the fill row is taken', () => {
    expect(view(fillGaps([], [r('2012', 'B', 2, 'EUR')]))).toEqual([['2012', 'B', 2]]);
  });
});

describe('extractRows with aliases', () => {
  const view = (rows: any[]) => rows.map((row) => [row._periodKey, row.val, row._concept]).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const nee = () => ({
    'us-gaap': {
      Revenues: usd([f('k12', '2013-02-20', '10-K', ...Y(2011), 15341), f('k12', '2013-02-20', '10-K', ...Y(2012), 14256)]),
      RegulatedAndUnregulatedOperatingRevenue: usd([f('k13', '2014-02-20', '10-K', ...Y(2013), 15136), f('k18', '2019-02-20', '10-K', ...Y(2018), 16727)]),
      RevenueFromContractWithCustomerIncludingAssessedTax: usd([f('k18', '2019-02-20', '10-K', ...Y(2018), 15400)]),
    },
  });

  test('NEE shape', () => {
    expect(view(extractRows(nee(), 'Y', {}, 'NEE').revenue)).toEqual([
      ['2011-12-31', 15341, 'Revenues'],
      ['2012-12-31', 14256, 'Revenues'],
      ['2013-12-31', 15136, 'RegulatedAndUnregulatedOperatingRevenue'],
      ['2018-12-31', 16727, 'RegulatedAndUnregulatedOperatingRevenue'],
    ]);
  });

  test('a listed alias never replaces a known total', () => {
    const k = (val: number, y: number) => f('k25', '2026-02-20', '40-F', ...Y(y), val);
    const facts = {
      'ifrs-full': {
        Revenue: usd([k(11908, 2025)]),
        RevenueFromContractsWithCustomers: usd([k(11881, 2025), k(9000, 2024)]),
      },
    };
    expect(view(extractRows(facts, 'Y', {}, 'AEM').revenue)).toEqual([
      ['2024-12-31', 9000, 'RevenueFromContractsWithCustomers'],
      ['2025-12-31', 11908, 'Revenue'],
    ]);
  });

  test('MC only', () => {
    const facts = {
      'us-gaap': {
        InvestmentBankingRevenue: usd([f('k25', '2026-02-20', '10-K', ...Y(2025), 1517)]),
        NetIncomeLoss: usd([f('k25', '2026-02-20', '10-K', ...Y(2025), 233)]),
      },
    };
    expect(extractRows(facts, 'Y', {}, 'MC').revenue.map((row) => row.val)).toEqual([1517]);
    expect(extractRows(facts, 'Y', {}, 'GS').revenue).toEqual([]);
    expect(extractRows(facts, 'Y', {}).revenue).toEqual([]);
  });

  test('SHEL: the D&A line stays when an interim report tags a part of it next to it, for its own ticker only', () => {
    const facts = {
      'ifrs-full': {
        DepreciationAndAmortisationExpense: usd([2015, 2016, 2017].map((y) => f(`k${y}`, `${y + 1}-03-12`, '20-F', ...Y(y), y))),
        AdjustmentsForDepreciationAndAmortisationExpense: usd([
          ...[2015, 2016, 2017, 2025].map((y) => f(`k${y}`, `${y + 1}-03-12`, '20-F', ...Y(y), y)),
          f('h26', '2026-07-30', '6-K', '2026-01-01', '2026-06-30', 11926),
        ]),
        DepreciationExpense: usd([f('h26', '2026-07-30', '6-K', '2026-01-01', '2026-06-30', 11297)]),
      },
    };
    expect(view(extractRows(facts, 'Y', {}, 'SHEL').depreciation).at(-1)).toEqual(['2025-12-31', 2025, 'AdjustmentsForDepreciationAndAmortisationExpense']);
    expect(view(extractRows(facts, 'Y', {}, 'OTHER').depreciation).at(-1)).toEqual(['2017-12-31', 2017, 'DepreciationAndAmortisationExpense']);
  });

  test('the bank rule comes first', () => {
    const k = (val: number) => f('k25', '2026-02-20', '10-K', ...Y(2025), val);
    const facts = {
      'us-gaap': {
        InterestIncomeExpenseNet: usd([k(60)]),
        NoninterestIncome: usd([k(40)]),
      },
      'ifrs-full': { RevenueFromContractsWithCustomers: usd([k(30)]) },
    };
    expect(view(extractRows(facts, 'Y', {}, 'BANK').revenue)).toEqual([['2025-12-31', 100, 'InterestIncomeExpenseNet + NoninterestIncome']]);
  });

  test('gross profit from a filled revenue', () => {
    const facts: any = nee();
    facts['us-gaap'].CostOfRevenue = usd([f('k13', '2014-02-20', '10-K', ...Y(2013), 9000)]);
    const gross = extractRows(facts, 'Y', {}, 'NEE').grossProfit.find((row) => row._periodKey === '2013-12-31');
    expect(gross).toMatchObject({ val: 6136, _concept: 'RegulatedAndUnregulatedOperatingRevenue - CostOfRevenue' });
  });

  test('a proven alias fills a row and keeps the sign rule', () => {
    const facts = {
      'us-gaap': {
        PaymentsToAcquirePropertyPlantAndEquipment: usd([
          f('k10', '2011-02-01', '10-K', ...Y(2008), 50),
          f('k10', '2011-02-01', '10-K', ...Y(2009), 60),
          f('k10', '2011-02-01', '10-K', ...Y(2010), 70),
          f('q10', '2010-05-01', '10-Q', ...Q1(2010), 15),
        ]),
        CapexTest: usd([
          f('k11', '2012-02-01', '10-K', ...Y(2009), 60),
          f('k11', '2012-02-01', '10-K', ...Y(2010), 70),
          f('k11', '2012-02-01', '10-K', ...Y(2011), -80),
          f('q11', '2011-05-01', '10-Q', ...Q1(2010), 15),
        ]),
      },
    };
    const row = extractRows(facts, 'Y', {}, 'TEST').capex.find((r) => r._periodKey === '2011-12-31');
    expect(row).toMatchObject({ val: 80, _concept: 'CapexTest' });
  });

  test('interest expense: the 2024 tag fills after InterestExpense stops', () => {
    const facts = {
      'us-gaap': {
        InterestExpense: usd([f('k23', '2024-02-20', '10-K', ...Y(2023), 100)]),
        InterestExpenseOperating: usd([f('k24', '2025-02-20', '10-K', ...Y(2023), 99), f('k24', '2025-02-20', '10-K', ...Y(2024), 120)]),
      },
    };
    expect(view(extractExtras(facts, 'Y', {}).interestExpense)).toEqual([
      ['2023-12-31', 100, 'InterestExpense'],
      ['2024-12-31', 120, 'InterestExpenseOperating'],
    ]);
  });

  test('a proven alias fills values and moves no filing', () => {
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
    const assets = extractRows(facts, 'Q', {}).assets;
    expect(assets.map((row) => [row._periodKey, row.val])).toContainEqual(['2013-06-30', 2200]);
  });
});

test('KEPT_CONCEPTS holds the listed fill aliases', () => {
  expect(KEPT.has('RegulatedAndUnregulatedOperatingRevenue')).toBe(true);
});
