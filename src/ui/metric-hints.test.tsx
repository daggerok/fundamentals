/// <reference types="bun" />
/// <reference lib="esnext" />
// Every metric says what it is (owner 2026-12-09: the Guide of every app explains each column or metric; the same test as
// accounts column-hints.test.tsx): the explanation of each metric the Guide lists is more than its name, in English and in
// Russian, so a new row cannot come back without one
import { afterAll, expect, test } from 'bun:test';
import { lang } from '../app/i18n';
import { INDUSTRY_ROWS_DEFS, SEC } from '../app/statements';
import { metricHint, metricName } from './words';

afterAll(() => lang.set('en'));

const all = () => [...SEC.flatMap((s) => [...s.metrics, ...(s.computed || [])]), ...INDUSTRY_ROWS_DEFS];
const words = (s: string) => s.trim().split(/\s+/).length;
// no hint, a hint that is the name again, or a few words that only spell the name out
const unexplained = () => all()
  .filter((m) => {
    const hint = metricHint(m.key, 'Y');
    const name = metricName(m.key) ?? m.label;
    return !hint || hint.trim().toLowerCase() === name.trim().toLowerCase() || words(hint) < 6;
  })
  .map((m) => m.key);

test('every metric the Guide lists explains itself in English', () => {
  lang.set('en');
  expect(all().length).toBeGreaterThan(70);
  expect(unexplained()).toEqual([]);
});

test('and in Russian, in words other than the English ones', () => {
  lang.set('ru');
  expect(unexplained()).toEqual([]);
  const same = all().filter((m) => {
    const ru = metricHint(m.key, 'Y');
    lang.set('en');
    const en = metricHint(m.key, 'Y');
    lang.set('ru');
    return ru === en;
  }).map((m) => m.key);
  expect(same).toEqual([]);
  lang.set('en');
});

test('a row with a formula keeps it, a line as reported says what it is', () => {
  lang.set('en');
  expect(metricHint('ebitda', 'Y')).toBe('EBITDA = operating income + D&A');
  expect(metricHint('interestCoverage', 'Y')).toStartWith('Interest coverage = operating income / interest expense');
  expect(metricHint('revenue', 'Y')).toStartWith('Total sales of the company');
  expect(metricHint('nosuchkey', 'Y')).toBeUndefined();
});
