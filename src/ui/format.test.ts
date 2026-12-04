/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { compact, DASH, days, formatValue, money, monthDay, percent, perShare, ratio, readTime, rowUnit, sectionCurrency, shares, stamp } from './format';

test('money in millions: no decimals from 1,000 M up, one fixed decimal below', () => {
  expect(money(2_894_307_700_000)).toBe('2,894,308');
  expect(money(1_587_415_000_000)).toBe('1,587,415');
  expect(money(383_285_000_000)).toBe('383,285');
  expect(money(1_051_000_000)).toBe('1,051');
  expect(money(509_000_000)).toBe('509.0');
  expect(money(346_440_000)).toBe('346.4');
  // a value that would round to 1,000.0 takes the whole number rule
  expect(money(999_960_000)).toBe('1,000');
  expect(money(999_940_000)).toBe('999.9');
  expect(money(0)).toBe('0.0');
});

test('a negative value has an ASCII minus, and a value that rounds to zero has none', () => {
  expect(money(-110_560_000_000)).toBe('-110,560');
  expect(money(-42_000_000)).toBe('-42.0');
  expect(money(-40_000)).toBe('0.0');
  expect(perShare(-0.25)).toBe('-0.25');
  expect(percent(-3.04)).toBe('-3.0%');
  expect(money(-1e9).charCodeAt(0)).toBe(0x2d);
});

test('per share with two decimals, percents with one, ratios with two and an x, share counts in millions with one', () => {
  expect(perShare(6.125)).toBe('6.13');
  expect(perShare(5012.4)).toBe('5,012.40');
  expect(percent(44.4567)).toBe('44.5%');
  expect(percent(1234.5)).toBe('1,234.5%');
  expect(ratio(1.8)).toBe('1.80x');
  expect(shares(3_445_000_000)).toBe('3,445.0');
  expect(shares(3_732_800_000)).toBe('3,732.8');
  // days with one decimal, the row name says the unit (DSO, days)
  expect(days(36.44)).toBe('36.4');
  expect(formatValue(1234.56, 'd')).toBe('1,234.6');
  expect(rowUnit('d', 'USD', 'USD')).toBe('');
});

test('unknown is "--" for every kind', () => {
  for (const unit of ['$M', '$', '%', 'x', '#M', 'd', 'other']) {
    expect(formatValue(null, unit)).toBe(DASH);
    expect(formatValue(undefined, unit)).toBe(DASH);
    expect(formatValue(Number.NaN, unit)).toBe(DASH);
    expect(formatValue(Number.POSITIVE_INFINITY, unit)).toBe(DASH);
  }
  expect(DASH).toBe('--');
});

test('formatValue picks the rule by the unit of the metric', () => {
  expect(formatValue(81_797_000_000, '$M')).toBe('81,797');
  expect(formatValue(1.26, '$')).toBe('1.26');
  expect(formatValue(44.53, '%')).toBe('44.5%');
  expect(formatValue(0.5, 'x')).toBe('0.50x');
  expect(formatValue(15_000_000_000, '#M')).toBe('15,000.0');
  expect(formatValue(7, 'other')).toBe('7');
});

test('the section head states one currency, or none when the money rows differ', () => {
  expect(sectionCurrency(['USD', 'USD', null])).toBe('USD');
  expect(sectionCurrency(['TWD', 'TWD'])).toBe('TWD');
  expect(sectionCurrency(['TWD', 'USD'])).toBeNull();
  expect(sectionCurrency([])).toBeNull();
});

test('a row repeats only the unit the cells and the head do not say', () => {
  expect(rowUnit('$M', 'USD', 'USD')).toBe('');
  expect(rowUnit('$M', null, 'USD')).toBe('');
  expect(rowUnit('$M', 'TWD', null)).toBe('TWD M');
  expect(rowUnit('$M', 'USD', null)).toBe('USD M');
  expect(rowUnit('$', 'USD', 'USD')).toBe('USD');
  expect(rowUnit('$', 'TWD', 'TWD')).toBe('TWD');
  expect(rowUnit('#M', null, null)).toBe('M');
  expect(rowUnit('%', 'USD', 'USD')).toBe('');
  expect(rowUnit('x', null, null)).toBe('');
});

test('axis labels are short, with the unit, one suffix for the whole axis', () => {
  const top = 5e11;
  expect([0, 1e11, 2e11, 5e11].map((v) => compact(v, '$M', 'USD', top))).toEqual(['0', '$100B', '$200B', '$500B']);
  expect(compact(1.2e12, '$M', 'USD')).toBe('$1.2T');
  expect(compact(5e8, '$M', null, 1.5e9)).toBe('$0.5B');
  expect(compact(-4e10, '$M', 'USD', 1e11)).toBe('-$40B');
  // another currency: no $, the title names it
  expect(compact(2e12, '$M', 'TWD', 3e12)).toBe('2T');
  // share counts have no currency
  expect(compact(8e8, '#M', 'USD', 1.6e10)).toBe('0.8B');
  expect(compact(16e9, '#M', null)).toBe('16B');
  expect(compact(6.5, '$', 'USD')).toBe('$6.5');
  expect(compact(-0.25, '$', 'USD')).toBe('-$0.25');
  expect(compact(40, '$', 'TWD')).toBe('40');
  expect(compact(12.5, '%')).toBe('12.5%');
  expect(compact(-20, '%')).toBe('-20%');
  expect(compact(1.8, 'x')).toBe('1.8x');
  expect(compact(500, '$M', 'USD')).toBe('$500');
  expect(compact(Number.NaN, '%')).toBe(DASH);
});

test('dates of the company header: a UTC stamp of the cache file time, the month and day of the fiscal year end', () => {
  expect(stamp('2026-12-03T12:27:04.478801+00:00')).toBe('2026-12-03 12:27 UTC');
  expect(stamp('2026-12-03T07:27:04-05:00')).toBe('2026-12-03 12:27 UTC');
  expect(stamp('2026-09-26')).toBe('2026-09-26');
  expect(stamp('soon')).toBe(DASH);
  expect(stamp(undefined)).toBe(DASH);
  expect(monthDay('2026-09-26', 'en')).toBe('Sep 26');
  expect(monthDay('2026-09-26', 'ru')).toBe('26 сен');
  expect(monthDay('2025-12-31', 'en')).toBe('Dec 31');
  expect(monthDay(null, 'en')).toBe(DASH);
});

test('indexed growth of Compare mode: one fixed decimal, 100 at the start', () => {
  expect(formatValue(100, 'idx')).toBe('100.0');
  expect(formatValue(185.349, 'idx')).toBe('185.3');
  expect(formatValue(null, 'idx')).toBe('--');
});

test('readTime: the As of stamp in the app language and the visitor time zone, like accounts; empty when it does not parse', () => {
  const iso = '2026-12-03T16:14:36.537801+00:00';
  const opts = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } as const;
  expect(readTime(iso, 'en')).toBe(new Date(iso).toLocaleString('en-US', opts));
  expect(readTime(iso, 'ru')).toBe(new Date(iso).toLocaleString('ru-RU', opts));
  expect(readTime(Date.parse(iso), 'en')).toBe(readTime(iso, 'en'));
  expect(readTime(undefined, 'en')).toBe('');
  expect(readTime('later', 'en')).toBe('');
});
