/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { csvCell, csvFileName, csvValue, sectionCsv, sectionTsv, tsvCell, type CsvRow, type CsvWords } from './csv';

const words: CsvWords = {
  period: 'Period',
  periodEnd: 'Period end',
  notes: 'Notes',
  unitOf: (unit, cur) => (unit === '$M' ? `${cur}, millions` : unit === '$' ? `${cur} per share` : unit === '%' ? '%' : unit === '#M' ? 'millions' : ''),
  nm: 'n/m',
  nmWhy: (r) => (r === 'negativeEquity' ? 'equity is zero or negative' : r),
  derivedHow: (k) => (k === 'fyMinus9m' ? 'derived: FY minus 9 months' : k),
};

test('cells are quoted only when they hold a comma, a quote or a line break', () => {
  expect(csvCell('Revenue')).toBe('Revenue');
  expect(csvCell('Revenue (USD, millions)')).toBe('"Revenue (USD, millions)"');
  expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  expect(csvCell('a\nb')).toBe('"a\nb"');
});

test('values are plain numbers: money and shares in millions, the rest as they are, nothing for none', () => {
  expect(csvValue(391_035_000_000, '$M')).toBe('391035');
  expect(csvValue(-110_560_400_000, '$M')).toBe('-110560.4');
  expect(csvValue(15_408_095_000, '#M')).toBe('15408.095');
  expect(csvValue(6.08, '$')).toBe('6.08');
  expect(csvValue(46.20646, '%')).toBe('46.20646');
  // no float noise from the division
  expect(csvValue(300_000, '$M')).toBe('0.3');
  expect(csvValue(null, '$M')).toBe('');
  expect(csvValue(Number.NaN, '%')).toBe('');
});

test('one line per period with its end date, one column per row with its unit, n/m empty and explained, derived noted', () => {
  const rows: CsvRow[] = [
    { label: 'Revenue', unit: '$M', currency: 'USD', series: [
      { label: '2025 Q3', periodKey: '2025-06-28', value: 94_036_000_000 },
      { label: '2025 Q4', periodKey: '2025-09-27', value: 102_466_000_000, derived: 'fyMinus9m' },
      { label: 'TTM', periodKey: 'TTM', value: 416_161_000_000 },
    ] },
    { label: 'Net Income', unit: '$M', currency: 'USD', series: [
      { label: '2025 Q3', periodKey: '2025-06-28', value: 23_434_000_000 },
      { label: '2025 Q4', periodKey: '2025-09-27', value: 27_466_000_000, derived: 'fyMinus9m' },
      { label: 'TTM', periodKey: 'TTM', value: null },
    ] },
    { label: 'ROE (TTM)', unit: '%', currency: null, series: [
      { label: '2025 Q3', periodKey: '2025-06-28', value: null, nm: 'negativeEquity' },
      { label: '2025 Q4', periodKey: '2025-09-27', value: 151.9 },
      { label: 'TTM', periodKey: 'TTM', value: null },
    ] },
  ];
  const periods = [{ key: '2025-06-28', label: '2025 Q3' }, { key: '2025-09-27', label: '2025 Q4' }, { key: 'TTM', label: 'TTM' }];
  expect(sectionCsv(rows, periods, words)).toBe([
    'Period,Period end,"Revenue (USD, millions)","Net Income (USD, millions)",ROE (TTM) (%),Notes',
    '2025 Q3,2025-06-28,94036,23434,,ROE (TTM) (n/m: equity is zero or negative)',
    '2025 Q4,2025-09-27,102466,27466,151.9,"Revenue, Net Income (derived: FY minus 9 months)"',
    'TTM,,416161,,,',
    '',
  ].join('\n'));
});

test('a row of another currency says it; a row with no unit word keeps its bare name', () => {
  const rows: CsvRow[] = [
    { label: 'Revenue', unit: '$M', currency: 'TWD', series: [{ label: '2025', periodKey: '2025-12-31|FY', value: 3_809_054_000_000 }] },
    { label: 'Debt/Equity', unit: 'x', currency: null, series: [{ label: '2025', periodKey: '2025-12-31|FY', value: 0.2 }] },
  ];
  expect(sectionCsv(rows, [{ key: '2025-12-31|FY', label: '2025' }], words)).toBe('Period,Period end,"Revenue (TWD, millions)",Debt/Equity,Notes\n2025,2025-12-31,3809054,0.2,\n');
});

test('the clipboard text is the same table tab-separated: no quotes, a tab or line break in a cell becomes a space', () => {
  const rows: CsvRow[] = [
    { label: 'Revenue', unit: '$M', currency: 'USD', series: [{ label: '2025', periodKey: '2025-12-31|FY', value: 1_500_000_000 }] },
    { label: 'Debt/Equity', unit: 'x', currency: null, series: [{ label: '2025', periodKey: '2025-12-31|FY', value: 0.2 }] },
  ];
  const periods = [{ key: '2025-12-31|FY', label: '2025' }];
  expect(sectionTsv(rows, periods, words)).toBe('Period\tPeriod end\tRevenue (USD, millions)\tDebt/Equity\tNotes\n2025\t2025-12-31\t1500\t0.2\t\n');
  expect(tsvCell('a\tb\r\nc')).toBe('a b c');
  expect(tsvCell('say "hi", ok')).toBe('say "hi", ok');
});

test('the file name: ticker, section, period kind', () => {
  expect(csvFileName('AAPL', 'section.income', 'Y')).toBe('AAPL-income-Y.csv');
  expect(csvFileName('brk.b', 'section.pershare', 'Q')).toBe('BRK.B-pershare-Q.csv');
  expect(csvFileName('', 'section.cash', 'I')).toBe('company-cash-I.csv');
});
