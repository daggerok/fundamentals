/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync } from 'node:fs';
import { extractRows } from './concepts';
import { type DataMode, type ExtractedFact, detectPrimaryCurrency, extractMetric, normalizeFacts, periodLabels } from './data-utils';

// Which periods exist and how they are labelled (financial review F7, F8, F9). Expected values are the cached
// SEC facts in data/fundamentals (values in USD).

function load(ticker: string): any | null {
  const url = new URL(`../data/fundamentals/${ticker}.json`, import.meta.url);
  return existsSync(url) ? normalizeFacts(JSON.parse(readFileSync(url, 'utf8'))) : null;
}

/** The rows and column labels proc() in app/process.ts shows. */
function table(ticker: string, mode: DataMode) {
  const facts = load(ticker);
  if (!facts) return null;
  const rows = extractRows(facts, mode, { preferUsd: false, preferredCurrency: detectPrimaryCurrency(facts, mode) }, ticker);
  const labels = periodLabels(Object.values(rows).flat(), mode);
  const at = (metric: string, periodKey: string) => rows[metric]?.find((row) => row._periodKey === periodKey);
  return { rows, labels, at };
}

const labelsOf = (labels: Map<string, string>, keys: string[]) => Object.fromEntries(keys.map((key) => [key, labels.get(key)]));

describe('fiscal labels follow each period own year end (F7)', () => {
  test('RGLD moved from a June to a December year end in 2021: both calendars keep their own years', () => {
    const y = table('RGLD', 'Y');
    const q = table('RGLD', 'Q');
    if (!y || !q) return;
    expect(labelsOf(y.labels, ['2020-06-30', '2022-12-31', '2025-12-31'])).toEqual({
      '2020-06-30': '2020',
      '2022-12-31': '2022',
      '2025-12-31': '2025',
    });
    expect(labelsOf(q.labels, ['2020-12-31', '2025-06-30', '2025-12-31|FY', '2026-03-31'])).toEqual({
      '2020-12-31': '2021 Q2', // fiscal year ending June 2021
      '2025-06-30': '2025 Q2',
      '2025-12-31|FY': '2025 FY',
      '2026-03-31': '2026 Q1', // the year ending 2026-12-31 is not filed yet: latest year end plus one year
    });
  });

  test('RGLD fiscal 2021 (to June) and the recast calendar 2021 are both 2021: they show their dates', () => {
    const y = table('RGLD', 'Y');
    if (!y) return;
    expect(labelsOf(y.labels, ['2021-06-30', '2021-12-31'])).toEqual({ '2021-06-30': '2021-06-30', '2021-12-31': '2021-12-31' });
  });

  test('DECK moved from a December to a March year end in 2014', () => {
    const y = table('DECK', 'Y');
    const q = table('DECK', 'Q');
    if (!y || !q) return;
    expect(labelsOf(y.labels, ['2013-12-31', '2016-03-31'])).toEqual({ '2013-12-31': '2013', '2016-03-31': '2016' });
    expect(labelsOf(q.labels, ['2013-09-30', '2015-12-31'])).toEqual({ '2013-09-30': '2013 Q3', '2015-12-31': '2016 Q3' });
  });

  test('NOW: a June year quarter and the transition to December (no annual period covers 2011-09-30)', () => {
    const q = table('NOW', 'Q');
    if (!q) return;
    expect(labelsOf(q.labels, ['2011-06-30', '2011-09-30', '2012-03-31'])).toEqual({
      '2011-06-30': '2011 Q4',
      '2011-09-30': '2011 Q3', // the next year end minus one year: 2011-12-31
      '2012-03-31': '2012 Q1',
    });
  });

  test('RF: a 52-week buyback duration in a 10-K is not a fiscal year end and does not move the quarters', () => {
    const y = table('RF', 'Y');
    const q = table('RF', 'Q');
    if (!y || !q) return;
    expect(y.labels.get('2014-12-31')).toBe('2014');
    expect(labelsOf(q.labels, ['2014-03-31', '2014-03-31|FY', '2014-12-31|FY'])).toEqual({
      '2014-03-31': '2014 Q1',
      '2014-03-31|FY': '2014-03-31 FY',
      '2014-12-31|FY': '2014 FY',
    });
  });

  test('unchanged: AAPL (September), MSFT (June), JNJ and HD (52/53 weeks), JPM (December)', () => {
    const aapl = [table('AAPL', 'Y'), table('AAPL', 'Q')];
    const msft = [table('MSFT', 'Y'), table('MSFT', 'Q')];
    const jnj = table('JNJ', 'Y');
    const hd = table('HD', 'Y');
    const jpm = [table('JPM', 'Y'), table('JPM', 'Q')];
    if (!aapl[0] || !aapl[1] || !msft[0] || !msft[1] || !jnj || !hd || !jpm[0] || !jpm[1]) return;
    expect(aapl[0].labels.get('2025-09-27')).toBe('2025');
    expect(labelsOf(aapl[1].labels, ['2025-12-27', '2026-06-27'])).toEqual({ '2025-12-27': '2026 Q1', '2026-06-27': '2026 Q3' });
    expect(msft[0].labels.get('2025-06-30')).toBe('2025');
    expect(labelsOf(msft[1].labels, ['2025-09-30', '2026-03-31'])).toEqual({ '2025-09-30': '2026 Q1', '2026-03-31': '2026 Q3' });
    expect(jnj.labels.get('2023-01-01')).toBe('2022');
    expect(labelsOf(hd.labels, ['2025-02-02', '2026-02-01'])).toEqual({ '2025-02-02': '2024', '2026-02-01': '2025' });
    expect(jpm[0].labels.get('2025-12-31')).toBe('2025');
    expect(jpm[1].labels.get('2026-09-30')).toBe('2026 Q3');
  });

  test('hand-made: June years, a transition gap, December years, a year not filed yet', () => {
    const row = (key: string) =>
      ({ _periodKey: key, _periodLabel: key, _fiscal: null, _derived: false }) as unknown as ExtractedFact;
    const keys = ['2022-06-30|FY', '2022-09-30', '2023-06-30|FY', '2023-09-30', '2024-03-31', '2024-12-31|FY', '2025-09-30'];
    expect(Object.fromEntries(periodLabels(keys.map(row), 'Q'))).toEqual({
      '2022-06-30|FY': '2022 FY',
      '2022-09-30': '2023 Q1',
      '2023-06-30|FY': '2023 FY',
      '2023-09-30': '2023 Q3', // no year end within a year after it: the next one (2024-12-31) minus one year
      '2024-03-31': '2024 Q1',
      '2024-12-31|FY': '2024 FY',
      '2025-09-30': '2025 Q3', // 2025 is not filed yet: 2024-12-31 plus one year
    });
  });
});

describe('a 10-K is annual whatever fp it carries (F8)', () => {
  test('CDE: the FY2016 column exists and FY2017 has its balance sheet (10-Ks tagged fp Q4)', () => {
    const y = table('CDE', 'Y');
    if (!y) return;
    expect(y.labels.get('2016-12-31')).toBe('2016');
    expect(y.at('revenue', '2016-12-31')?.val).toBe(571897000);
    expect(y.at('assets', '2016-12-31')?.val).toBe(1318909000);
    expect(y.at('assets', '2017-12-31')?.val).toBe(1701175000);
  });

  test('MA FY2017 assets and CHTR FY2017 balance sheet fill', () => {
    const ma = table('MA', 'Y');
    const chtr = table('CHTR', 'Y');
    if (!ma || !chtr) return;
    expect(ma.at('assets', '2017-12-31')?.val).toBe(21329000000);
    expect(chtr.at('assets', '2017-12-31')?.val).toBe(146623000000);
    // Parent equity like every other year, not the total with noncontrolling interests.
    expect(chtr.at('equity', '2017-12-31')).toMatchObject({ val: 39084000000, _concept: 'StockholdersEquity' });
  });

  test('the 13-week Q4 duration inside such a 10-K is the reported Q4 column, next to the annual one (F10)', () => {
    const q = table('CHTR', 'Q');
    if (!q) return;
    expect(q.labels.get('2017-12-31|FY')).toBe('2017 FY');
    expect(q.labels.get('2017-12-31')).toBe('2017 Q4');
    expect(q.at('revenue', '2017-12-31')).toMatchObject({ val: 10602000000, _derived: false });
    expect(q.at('revenue', '2017-12-31|FY')?.val).toBe(41581000000);
  });

  test('hand-made: a 10-K row with fp Q4 makes an annual column, a 10-Q row with fp FY does not', () => {
    const facts = {
      'us-gaap': {
        Revenues: {
          units: {
            USD: [
              { start: '2016-01-01', end: '2016-12-31', val: 100, accn: 'k', fy: 2016, fp: 'Q4', form: '10-K', filed: '2017-02-09' },
              { start: '2017-01-01', end: '2017-12-31', val: 120, accn: 'q', fy: 2017, fp: 'FY', form: '10-Q', filed: '2018-05-01' },
            ],
          },
        },
      },
    };
    expect(extractMetric(facts, ['Revenues'], 'Y').map((row) => [row._periodKey, row.val])).toEqual([['2016-12-31', 100]]);
  });
});

describe('the predecessor merge keeps the old filings own quarters (F9)', () => {
  test('XOM 2025 Q2 and Q3 show the balance sheet of the old CIK 10-Qs, revenue from the newest filing', () => {
    const q = table('XOM', 'Q');
    if (!q) return;
    expect(labelsOf(q.labels, ['2025-06-30', '2025-09-30'])).toEqual({ '2025-06-30': '2025 Q2', '2025-09-30': '2025 Q3' });
    expect(q.at('assets', '2025-06-30')).toMatchObject({ val: 447597000000, accn: '0000034088-25-000042' });
    expect(q.at('equity', '2025-06-30')?.val).toBe(262593000000);
    expect(q.at('assets', '2025-09-30')).toMatchObject({ val: 454340000000, accn: '0000034088-25-000061' });
    expect(q.at('equity', '2025-09-30')?.val).toBe(260561000000);
    expect(q.at('revenue', '2025-09-30')).toMatchObject({ val: 85294000000, accn: '0002115436-26-000020' });
  });
});
