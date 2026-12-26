/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The company verdict (app/scorecard.ts): the rules on made-up verdicts, then real companies of the published cache
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cachedAt } from '../cache-at';
import { hasQuarterlyReports } from './period';
import { proc } from './process';
import { areaScore, LEADS, scorecard, starScore, type Area } from './scorecard';
import { verdictOf, type Verdict, type VerdictReason, type VerdictResult } from './verdict';

const r = (verdict: Verdict, reason: VerdictReason = 'level'): VerdictResult => ({ verdict, reason, params: {} });
/** verdictFor of a made-up industrial company: each area's lead rows all get the area's verdict */
function company(areas: Partial<Record<Area, Verdict>>, reasons: Record<string, VerdictReason> = {}) {
  const of = new Map<string, Verdict>();
  (Object.keys(areas) as Area[]).forEach((a) => LEADS.industrial[a].forEach((k) => of.set(k, areas[a]!)));
  return (key: string) => r(of.get(key) ?? 'none', reasons[key]);
}
const ALL_GOOD = { growth: 'good', profitability: 'good', cash: 'good', balance: 'good', shareholders: 'good' } as const;

test('an area: the mean of its lead rows, no verdict left out; its worst row is the first weak, else so-so one', () => {
  const lead = (key: string, v: Verdict) => ({ key, result: r(v) });
  expect(areaScore('growth', [lead('revenue', 'good'), lead('epsDiluted', 'good'), lead('fcfPerShare', 'soso')])).toMatchObject({ verdict: 'good', worst: { key: 'fcfPerShare' } });
  expect(areaScore('growth', [lead('revenue', 'good'), lead('epsDiluted', 'weak')])).toMatchObject({ verdict: 'soso', worst: { key: 'epsDiluted' } });
  expect(areaScore('growth', [lead('revenue', 'weak'), lead('epsDiluted', 'soso'), lead('fcfPerShare', 'none')])).toMatchObject({ verdict: 'weak', worst: { key: 'revenue' } });
  expect(areaScore('growth', [lead('revenue', 'none')])).toEqual({ area: 'growth', verdict: 'none', leads: [lead('revenue', 'none')] });
  // all good: no worst row, nothing to point at
  expect(areaScore('cash', [lead('fcfMargin', 'good')]).worst).toBeUndefined();
});

test('a hard floor (a loss, interest covered under 1.5x) keeps its area at so-so at best', () => {
  const leads = [{ key: 'opMargin', result: r('good') }, { key: 'netMargin', result: r('good') }, { key: 'roe', result: r('soso', 'loss') }];
  expect(areaScore('profitability', leads).verdict).toBe('soso');
});

test('the company: weighted areas; one weak area keeps it at so-so, two (or a weak balance sheet with a weak cash flow) make it weak', () => {
  expect(scorecard(null, company(ALL_GOOD)).verdict).toBe('good');
  expect(scorecard(null, company({ ...ALL_GOOD, shareholders: 'weak' })).verdict).toBe('soso');
  expect(scorecard(null, company({ ...ALL_GOOD, growth: 'weak', shareholders: 'weak' })).verdict).toBe('weak');
  expect(scorecard(null, company({ ...ALL_GOOD, balance: 'weak', cash: 'weak' })).verdict).toBe('weak');
  // so-so everywhere is so-so; the weights decide between: growth and cash so-so (45 of 100) still good (1.55), growth and
  // profitability so-so (55 of 100) so-so (1.45)
  expect(scorecard(null, company({ growth: 'soso', profitability: 'soso', cash: 'soso', balance: 'soso', shareholders: 'soso' })).verdict).toBe('soso');
  expect(scorecard(null, company({ ...ALL_GOOD, growth: 'soso', cash: 'soso' })).verdict).toBe('good');
  expect(scorecard(null, company({ ...ALL_GOOD, growth: 'soso', profitability: 'soso' })).verdict).toBe('soso');
});

test('fewer than 3 judged areas is no verdict; the problems are the weakest areas first, then the heaviest', () => {
  expect(scorecard(null, company({ growth: 'good', cash: 'good' })).verdict).toBe('none');
  const sc = scorecard(null, company({ ...ALL_GOOD, shareholders: 'weak', growth: 'soso', balance: 'soso' }));
  expect(sc.problems.map((a) => a.area)).toEqual(['shareholders', 'growth', 'balance']);
});

test('an industry judges only the areas it has rows for: an insurer has no cash flow and no balance sheet area', () => {
  const sc = scorecard('insurer', () => r('good'));
  expect(sc.areas.map((a) => a.area)).toEqual(['growth', 'profitability', 'shareholders']);
  expect(sc.verdict).toBe('good');
});

test('stars and n/all: strong 1, so-so half, weak 0, no verdict not counted; stars by 20% steps, the band at 70 and 40', () => {
  expect(starScore(['good', 'good', 'good', 'good', 'good'])).toMatchObject({ n: 5, all: 5, pct: 100, stars: 5, band: 'good' });
  // 6 strong, 4 so-so of 10: 8 points, 80% is four stars (five need more than 80%)
  const mixed = [...Array(6).fill('good'), ...Array(4).fill('soso'), 'none', undefined] as const;
  expect(starScore(mixed)).toMatchObject({ n: 8, all: 10, pct: 80, stars: 4, band: 'good', good: 6, soso: 4, weak: 0 });
  expect(starScore(['good', 'soso', 'weak'])).toMatchObject({ n: 1.5, all: 3, pct: 50, stars: 3, band: 'soso' });
  expect(starScore(['weak', 'weak', 'soso'])).toMatchObject({ pct: 17, stars: 1, band: 'weak' });
  expect(starScore(['none', undefined])).toBeNull();
});

// the published cache
const log = console.log;
beforeAll(() => {
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
});
const file = (ticker: string) => join(__dirname, '..', '..', 'data', 'fundamentals', `${ticker}.json`);
function real(ticker: string) {
  const d = cachedAt(`${ticker}.json`);
  const annual = proc(d.facts, 'Y', false, ticker, d.sic);
  const quarterly = hasQuarterlyReports(annual.reporting.availableForms) ? proc(d.facts, 'Q', false, ticker, d.sic) : null;
  return scorecard(annual.industry.kind, (k) => verdictOf(k, { annual, quarterly }));
}
const cached = ['AAPL', 'F', 'NEE'].every((t) => existsSync(file(t)));

describe.skipIf(!cached)('the cache', () => {
  test('AAPL is good in every area', () => {
    const sc = real('AAPL');
    expect(sc.verdict).toBe('good');
    expect(sc.problems).toEqual([]);
  });
  test('F is weak: growth, profitability and the balance sheet weak', () => {
    const sc = real('F');
    expect(sc.verdict).toBe('weak');
    expect(sc.areas.filter((a) => a.verdict === 'weak').map((a) => a.area)).toEqual(['growth', 'profitability', 'balance']);
  });
  test('NEE (a utility) is so-so: strong growth and profitability, a weak balance sheet (net debt against EBITDA)', () => {
    const sc = real('NEE');
    expect(sc.verdict).toBe('soso');
    expect(sc.problems[0]).toMatchObject({ area: 'balance', verdict: 'weak', worst: { key: 'netDebtToEbitda' } });
  });
});

test('the verdict panel: a meter segment per lead row, and it opens on the first problem area, else the first area', async () => {
  const { areaMeter, defaultArea } = await import('./scorecard');
  const sc = scorecard(null, company({ ...ALL_GOOD, balance: 'weak', growth: 'soso' }, {}));
  expect(areaMeter(sc.areas.find((a) => a.area === 'balance')!)).toEqual(['weak', 'weak', 'weak']);
  expect(defaultArea(sc)).toBe('balance');
  expect(defaultArea(scorecard(null, company(ALL_GOOD)))).toBe('growth');
  expect(defaultArea({ verdict: 'none', areas: [], problems: [] })).toBeNull();
});
