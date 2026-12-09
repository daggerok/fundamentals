/// <reference types="bun" />
/// <reference lib="esnext" />
// The explanation of a verdict mark (owner 2026-12-09: "we need to have some kind of explanations"): one text per reason
// with its numbers, the basis and the rule's thresholds, in English and in Russian; the basis note next to a glyph
import { expect, test } from 'bun:test';
import { withLang } from '../app/i18n';
import type { VerdictReason, VerdictResult } from '../app/verdict';
import type { Rule } from '../app/verdict-rules';
import { basisNote, explainLines, explainVerdict, ruleLine } from './verdict-explain';
import { starLines } from './Stars';

const TTM = { kind: 'ttm', label: '2026 Q3' } as const;
const FY = { kind: 'fy', label: '2025' } as const;
const GROWTH: Rule = { kind: 'growth', profit: true };
const LEVEL: Rule = { kind: 'level', good: 15, weak: 5 };

/** one sample for every reason: the result and the rule that would give it */
const SAMPLES: Record<VerdictReason, { result: VerdictResult; rule?: Rule; unit: string; has: string }> = {
  growth: { result: { verdict: 'soso', reason: 'growth', params: { g1: -3.5, g3: 15.5 }, basis: TTM }, rule: GROWTH, unit: '$M', has: '-3.5% on the year, +15.5% a year over 3 years' },
  loss: { result: { verdict: 'weak', reason: 'loss', params: { value: -4 }, basis: TTM }, rule: GROWTH, unit: '$M', has: 'A loss' },
  lossShrinking: { result: { verdict: 'soso', reason: 'lossShrinking', params: { value: -2, prev: -4 }, basis: TTM }, rule: GROWTH, unit: '$M', has: 'smaller than a year before' },
  turnedProfitable: { result: { verdict: 'good', reason: 'turnedProfitable', params: { value: 2, prev: -1 }, basis: FY }, rule: GROWTH, unit: '$M', has: 'Turned profitable' },
  growthLevel: { result: { verdict: 'good', reason: 'growthLevel', params: { value: 8.2 }, basis: TTM }, rule: { kind: 'baseGrowth', base: 'revenue', years: 1, good: 5, weak: 0 }, unit: '%', has: 'Growth +8.2%' },
  level: { result: { verdict: 'soso', reason: 'level', params: { value: 12, good: 15, weak: 5 }, basis: TTM }, rule: LEVEL, unit: '%', has: '12.0%: good from 15.0%, weak past 5.0%' },
  weakOnlyNow: { result: { verdict: 'soso', reason: 'weakOnlyNow', params: { value: 4 }, basis: TTM }, rule: LEVEL, unit: '%', has: 'weak this year only' },
  floor: { result: { verdict: 'weak', reason: 'floor', params: { value: 1, floor: 1.5 }, basis: TTM }, rule: { kind: 'level', good: 4, weak: 2, floor: 1.5 }, unit: 'x', has: 'under the floor of 1.50x' },
  belowMedian: { result: { verdict: 'soso', reason: 'belowMedian', params: { value: 10, median: 20 }, basis: TTM }, rule: { kind: 'level', good: 15, weak: 5, trend: true }, unit: '%', has: 'under its 5-year median 20.0%' },
  history: { result: { verdict: 'weak', reason: 'history', params: { value: 30, median: 40, diff: -10 }, basis: FY }, rule: { kind: 'history', years: 5, mode: 'pointsUnder', good: 3, weak: 8 }, unit: '%', has: 'against its own median 40.0%' },
  sum3: { result: { verdict: 'soso', reason: 'sum3', params: { value: 95.3 }, basis: TTM }, rule: { kind: 'sum3', of: 'payoutFcf', good: 90, weak: 120 }, unit: '%', has: '95.3% over the last 3 years' },
  lossCashPositive: { result: { verdict: 'soso', reason: 'lossCashPositive', params: {}, basis: TTM }, rule: { kind: 'sum3', of: 'cashConversion', good: 1, weak: 0.5 }, unit: 'x', has: 'while cash came in' },
  payoutNoFcf: { result: { verdict: 'weak', reason: 'payoutNoFcf', params: {}, basis: TTM }, rule: { kind: 'sum3', of: 'payoutFcf', good: 90, weak: 120 }, unit: '%', has: 'no free cash flow' },
  noPayout: { result: { verdict: 'none', reason: 'noPayout', params: {}, basis: TTM }, rule: { kind: 'sum3', of: 'payoutFcf', good: 90, weak: 120 }, unit: '%', has: 'Pays nothing out' },
  netCash: { result: { verdict: 'good', reason: 'netCash', params: { value: -5 }, basis: TTM }, rule: { kind: 'netDebt' }, unit: '$M', has: 'more cash than debt' },
  netDebtRatio: { result: { verdict: 'weak', reason: 'netDebtRatio', params: { ratio: 6.7 }, basis: TTM }, rule: { kind: 'netDebt' }, unit: '$M', has: 'Net debt is 6.70x EBITDA' },
  negativeEquity: { result: { verdict: 'soso', reason: 'negativeEquity', params: { value: -3 }, basis: TTM }, rule: { kind: 'equity' }, unit: '$M', has: 'Equity below zero' },
  noDebt: { result: { verdict: 'good', reason: 'noDebt', params: {}, basis: TTM }, rule: LEVEL, unit: 'x', has: 'No interest to pay' },
  negativeEbitda: { result: { verdict: 'weak', reason: 'negativeEbitda', params: {}, basis: TTM }, rule: LEVEL, unit: 'x', has: 'EBITDA below zero' },
  shareChange: { result: { verdict: 'good', reason: 'shareChange', params: { value: -2.1 }, basis: TTM }, rule: { kind: 'shares', good: 0, weak: 3 }, unit: '#M', has: 'Share count -2.1% on the year' },
  noRule: { result: { verdict: 'none', reason: 'noRule', params: { why: 'spending' } }, rule: { kind: 'none', why: 'spending' }, unit: '$M', has: 'Spending' },
  noData: { result: { verdict: 'none', reason: 'noData', params: {} }, unit: '$M', has: 'No data' },
  stale: { result: { verdict: 'none', reason: 'stale', params: {}, basis: FY }, rule: LEVEL, unit: '%', has: 'Not reported lately' },
  short: { result: { verdict: 'none', reason: 'short', params: {}, basis: FY }, rule: GROWTH, unit: '$M', has: 'Not enough history' },
  revenueCheck: { result: { verdict: 'none', reason: 'revenueCheck', params: {}, basis: FY }, rule: GROWTH, unit: '$M', has: 'may not be the total' },
  nm: { result: { verdict: 'none', reason: 'nm', params: { nm: 'x' }, basis: FY }, rule: LEVEL, unit: '%', has: 'No data' },
};

test('every reason has an explanation with its numbers, in English and in Russian, and none is left in English in Russian', () => {
  for (const [reason, s] of Object.entries(SAMPLES)) {
    const en = explainVerdict(s.result, s.rule, s.unit);
    expect(en, reason).toContain(s.has);
    const ru = withLang('ru', () => explainVerdict(s.result, s.rule, s.unit));
    expect(ru.length, reason).toBeGreaterThan(0);
    // the lines that carry words are translated: a Russian text has Cyrillic in every line but the bare glyph ones
    if (s.result.verdict !== 'none' || s.result.basis) expect(ru, reason).toMatch(/[а-яё]/i);
  }
});

test('the Operating CF of MA: so-so on the last 12 months to 2026 Q3, with the thresholds of the growth rule', () => {
  const s = SAMPLES.growth;
  expect(explainLines(s.result, s.rule, s.unit)).toEqual([
    '≈ So-so: -3.5% on the year, +15.5% a year over 3 years',
    'Judged on the last 12 months to 2026 Q3 (balances at that quarter), whatever period the chart shows',
    'Rule: Good is +5% or more on the year with no fall over 3 years; weak is -15% or worse on the year with a fall over 3 years, or a loss; else so-so',
  ]);
  expect(withLang('ru', () => explainLines(s.result, s.rule, s.unit)[0])).toBe('≈ Средне: -3.5% за год, +15.5% в год за 3 года');
});

test('the rule line: growth rows say their thresholds, a weak-only-now result says why it is so-so, a row without a rule says nothing', () => {
  expect(ruleLine(SAMPLES.growth.result, { kind: 'growth', profit: false }, '$M')).toContain('-5% or worse on the year');
  expect(ruleLine(SAMPLES.weakOnlyNow.result, LEVEL, '%')).toContain('weak needs the year before to be weak too');
  expect(ruleLine(SAMPLES.level.result, LEVEL, '%')).toBe('Good from 15.0%, weak below 5.0%');
  expect(ruleLine(SAMPLES.noData.result, undefined, '$M')).toBe('');
  expect(ruleLine(SAMPLES.noRule.result, { kind: 'none', why: 'spending' }, '$M')).toBe('');
});

test('the basis note shows only when the chart draws another period than the verdict was judged on', () => {
  const ttm: VerdictResult = { verdict: 'good', reason: 'growth', params: {}, basis: TTM };
  const fy: VerdictResult = { verdict: 'good', reason: 'growth', params: {}, basis: FY };
  // fiscal years drawn, judged on the TTM: the number beside the mark is another period
  expect(basisNote(ttm, { ttm: false, last: '2025' })).toBe('TTM 2026 Q3');
  // quarters drawn, the same quarter: still another thing (a quarter is not 12 months)
  expect(basisNote(ttm, { ttm: false, last: '2026 Q3' })).toBe('TTM 2026 Q3');
  // the TTM line drawn up to that quarter: the same period
  expect(basisNote(ttm, { ttm: true, last: '2026 Q3' })).toBe('');
  expect(basisNote(ttm, { ttm: true, last: '2026 Q2' })).toBe('TTM 2026 Q3');
  // judged on the fiscal year the chart ends on
  expect(basisNote(fy, { ttm: false, last: '2025' })).toBe('');
  expect(basisNote(fy, { ttm: false, last: '2024' })).toBe('FY 2025');
  expect(withLang('ru', () => basisNote(fy, { ttm: false, last: '2024' }))).toBe('FY 2025');
  expect(basisNote({ verdict: 'none', reason: 'noData', params: {} }, { ttm: false, last: '2025' })).toBe('');
});

test('the stars tooltip lists the judged charts strong first, then so-so, then weak, and leaves the unjudged out', () => {
  const m = (key: string, verdict: 'good' | 'soso' | 'weak' | 'none') => ({ key, label: key, unit: '%', verdict: { verdict, reason: 'level' as const, params: {} } });
  const lines = starLines([m('a', 'weak'), m('b', 'none'), m('c', 'good'), m('d', 'soso'), m('e', 'good')]);
  expect(lines.map((l) => l.key)).toEqual(['c', 'e', 'd', 'a']);
});
