/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { addCompany, alignSeries, chartPeriods, commonCurrency, compareColor, indexSeries, MAX_COMPARE, parseCompare, removeCompany, sharedPeriods } from './compare';
import type { Point } from './process';

test('the address lists up to four valid tickers, each once, in upper case', () => {
  expect(parseCompare('aapl,MSFT, nvda')).toEqual(['AAPL', 'MSFT', 'NVDA']);
  expect(parseCompare('AAPL,AAPL,<x>,,BRK.B,JPM,GS,MS')).toEqual(['AAPL', 'BRK.B', 'JPM', 'GS']);
  expect(parseCompare(null)).toEqual([]);
  expect(parseCompare('')).toEqual([]);
  expect(MAX_COMPARE).toBe(4);
});

test('add puts a company at the end once and stops at four; remove takes it out', () => {
  expect(addCompany(['AAPL'], 'msft')).toEqual(['AAPL', 'MSFT']);
  expect(addCompany(['AAPL'], 'AAPL')).toEqual(['AAPL']);
  expect(addCompany(['A', 'B', 'C', 'D'], 'E')).toEqual(['A', 'B', 'C', 'D']);
  expect(addCompany(['AAPL'], '<b>')).toEqual(['AAPL']);
  expect(removeCompany(['AAPL', 'MSFT'], 'AAPL')).toEqual(['MSFT']);
});

test('one color per company by its place, the chart colours of the theme', () => {
  expect([0, 1, 2, 3].map(compareColor)).toEqual(['var(--chart-emerald)', 'var(--chart-blue)', 'var(--chart-amber)', 'var(--chart-purple)']);
  expect(compareColor(4)).toBe('var(--chart-emerald)');
});

test('the shared periods are the labels every company has, in the first company order', () => {
  expect(sharedPeriods([['2021', '2022', '2023', '2024'], ['2022', '2023', '2024', '2025'], ['2023', '2024']])).toEqual(['2023', '2024']);
  expect(sharedPeriods([['2024 Q4', '2025 FY', '2025 Q1', 'TTM'], ['2025 Q1', '2025 FY', 'TTM']])).toEqual(['2025 FY', '2025 Q1', 'TTM']);
  expect(sharedPeriods([['2024']])).toEqual(['2024']);
  expect(sharedPeriods([])).toEqual([]);
  expect(sharedPeriods([['2024'], []])).toEqual([]);
});

test('a chart draws quarters only in Q mode and never the TTM sum', () => {
  expect(chartPeriods(['2025 Q3', '2025 Q4', '2025 FY', 'TTM'], 'Q')).toEqual(['2025 Q3', '2025 Q4']);
  expect(chartPeriods(['2024', '2025'], 'Y')).toEqual(['2024', '2025']);
  expect(chartPeriods(['2025 H1', 'TTM'], 'I')).toEqual(['2025 H1']);
});

const pt = (label: string, value: number | null, extra: Partial<Point> = {}): Point => ({ label, value, periodKey: `k-${label}`, ...extra });

test('a company is lined up on the shared labels; a label it lacks is an empty cell', () => {
  const s = [pt('2023', 1), pt('2024', 2), pt('2025', 3)];
  expect(alignSeries(s, ['2024', '2025', '2026']).map((p) => [p.label, p.value, p.periodKey])).toEqual([['2024', 2, 'k-2024'], ['2025', 3, 'k-2025'], ['2026', null, '2026']]);
});

test('indexed: the first period is 100, the rest grow from it; no index from a missing, zero or negative start', () => {
  const idx = indexSeries([pt('2023', 200, { derived: 'fyMinus9m' }), pt('2024', 300), pt('2025', null, { nm: 'x' }), pt('2026', 100)])!;
  expect(idx.map((p) => p.value)).toEqual([100, 150, null, 50]);
  expect(idx[0]!.derived).toBeUndefined();
  expect(idx[2]!.nm).toBeUndefined();
  expect(indexSeries([pt('2023', 0), pt('2024', 1)])).toBeNull();
  expect(indexSeries([pt('2023', -5), pt('2024', 1)])).toBeNull();
  expect(indexSeries([pt('2023', null), pt('2024', 1)])).toBeNull();
  expect(indexSeries([])).toBeNull();
});

test('one currency for the money rows when all companies report in it', () => {
  expect(commonCurrency(['USD', null, 'USD'])).toBe('USD');
  expect(commonCurrency(['USD', 'TWD'])).toBeNull();
});
