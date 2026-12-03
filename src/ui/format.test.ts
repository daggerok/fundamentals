/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { DASH, formatValue, money, percent, perShare, ratio, rowUnit, sectionCurrency, shares } from './format';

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
});

test('unknown is "--" for every kind', () => {
  for (const unit of ['$M', '$', '%', 'x', '#M', 'other']) {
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
