/// <reference lib="esnext" />
// The verdict of a row (owner 2026-12-04: good in the theme colour, so-so yellow, weak red; plan
// reports/2026-12-04-fundamentals-verdicts-plan.md): good, so-so, weak, or none, with the reason and the basis it was
// judged on. One verdict per row of a company, whatever period its chart draws: the basis is the trailing twelve months
// at the newest quarter (the TTM line of Q mode: flows summed, ratios on those sums, balances at the quarter) and the same
// line one, three and five years back; a company without 10-Q reports, or a row the quarters lack (an EPS without a Q4),
// is judged on its fiscal years. Single quarters never decide (in the cache 16% of neighbouring quarters would flip).
// Weak needs two signals (now and a year before) unless a hard floor is crossed: a loss, interest covered under 1.5x.
// Pure rules over Processed (app/process.ts), the rules of each row in app/verdict-rules.ts
import { minus, shareholderReturn } from './metrics';
import type { Point, Processed } from './process';
import { isQuarterKey, yearsEarlier } from './quarters';
import { ruleOf, type NoneWhy, type Rule } from './verdict-rules';

export type Verdict = 'good' | 'soso' | 'weak' | 'none';

/** why: a key of the verdict texts (ui words), with the numbers they name */
export type VerdictReason =
  | 'growth' | 'loss' | 'lossShrinking' | 'turnedProfitable' | 'growthLevel'
  | 'level' | 'weakOnlyNow' | 'floor' | 'belowMedian'
  | 'history' | 'sum3' | 'lossCashPositive' | 'payoutNoFcf' | 'noPayout'
  | 'netCash' | 'netDebtRatio' | 'negativeEquity' | 'noDebt' | 'negativeEbitda' | 'shareChange'
  | 'noRule' | 'noData' | 'stale' | 'short' | 'revenueCheck' | 'nm';

export type VerdictResult = {
  verdict: Verdict;
  reason: VerdictReason;
  /** the numbers of the reason: value, g1, g3, median, prev, ratio; `why` of a row without a rule, `nm` of an n/m */
  params: Record<string, number | string>;
  /** what it was judged on: the TTM at a quarter or a fiscal year, and that column's label (2026 Q2, 2025) */
  basis?: { kind: 'ttm' | 'fy'; label: string };
};

/** the company in both modes: Y always, Q when it files 10-Q reports */
export type VerdictInput = { annual: Processed | null; quarterly: Processed | null };

type Pt = { end: string; value: number | null; nm?: string; warn?: boolean };
type Line = { pts: Pt[]; kind: 'ttm' | 'fy'; label: (end: string) => string };

const DAY_MS = 86_400_000;
const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** a row last reported this long before the company's newest column says nothing about today */
const STALE_DAYS = 450;

const has = (p: Point) => p.value != null || !!p.nm;
const toPts = (series: readonly Point[] | undefined, keep: (p: Point) => boolean): Pt[] =>
  (series ?? []).filter((p) => keep(p) && has(p)).map((p) => ({ end: p.periodKey, value: isNum(p.value) ? p.value : null, ...(p.nm ? { nm: p.nm } : {}), ...(p.warn ? { warn: true } : {}) }));

/** the line a row is judged on: the TTM line of Q mode when it reaches as far as the fiscal years, else the fiscal years */
function lineOf(key: string, input: VerdictInput): Line | null {
  const { annual, quarterly } = input;
  const fy = annual ? toPts(annual.metricSeries[key] ?? annual.computedSeries[key], () => true) : [];
  const ttm = quarterly ? toPts(quarterly.ttmSeries[key], (p) => isQuarterKey(p.periodKey)) : [];
  if (ttm.length && (!fy.length || ttm.at(-1)!.end >= fy.at(-1)!.end)) return { pts: ttm, kind: 'ttm', label: (end) => quarterly!.getLabel(end) };
  if (fy.length) return { pts: fy, kind: 'fy', label: (end) => annual!.getLabel(end) };
  return null;
}

/** the point of a line `years` years before `end` (52 and 53 week years drift: app/quarters.ts yearsEarlier) */
function back(line: Line, end: string, years: number): Pt | undefined {
  const key = yearsEarlier(line.pts.map((p) => p.end), end, years);
  return key ? line.pts.find((p) => p.end === key) : undefined;
}
const valueBack = (line: Line, end: string, years: number): number | null => back(line, end, years)?.value ?? null;

/** the newest column of the company, to tell a row that stopped being reported */
/** the end of the newest column of a company, annual or quarterly */
export function newestEnd(input: VerdictInput): string | undefined {
  const keys = [...(input.annual?.periodKeys ?? []), ...(input.quarterly?.periodKeys.filter(isQuarterKey) ?? [])];
  return keys.length ? keys.reduce((a, b) => (a > b ? a : b)) : undefined;
}

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

/** the band of a value between two bounds: higher is better when good > weak, lower is better otherwise */
export function band(value: number, good: number, weak: number): Exclude<Verdict, 'none'> {
  const higher = good > weak;
  if (higher ? value >= good : value <= good) return 'good';
  if (higher ? value < weak : value > weak) return 'weak';
  return 'soso';
}

const down = (v: Verdict): Verdict => (v === 'good' ? 'soso' : v === 'soso' ? 'weak' : v);
const result = (verdict: Verdict, reason: VerdictReason, params: VerdictResult['params'] = {}): VerdictResult => ({ verdict, reason, params });
const round = (v: number, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;
const growthOf = (now: number, then: number, years: number) => (years === 1 ? (now / then - 1) * 100 : ((now / then) ** (1 / years) - 1) * 100);

/** an n/m cell read by its meaning */
function nmVerdict(nm: string, input: VerdictInput): VerdictResult {
  if (nm === 'noInterest') return result('good', 'noDebt');
  if (nm === 'negativeEquity') return result('none', 'negativeEquity');
  if (nm === 'negativeEbitda') {
    const debt = lineOf('netDebt', input)?.pts.at(-1)?.value;
    return isNum(debt) && debt > 0 ? result('weak', 'negativeEbitda') : result('none', 'nm', { nm });
  }
  if (nm === 'negativeIncome' || nm === 'negativeFcf') return result('weak', 'loss');
  return result('none', 'nm', { nm });
}

function growthRule(line: Line, last: Pt & { value: number }, profit: boolean): VerdictResult {
  const v = last.value;
  const prev = valueBack(line, last.end, 1);
  const prev3 = valueBack(line, last.end, 3);
  if (profit && v <= 0) return isNum(prev) && prev < 0 && v > prev ? result('soso', 'lossShrinking', { value: v, prev }) : result('weak', 'loss', { value: v });
  if (!isNum(prev)) return result('none', 'short');
  if (prev <= 0) return profit ? result('good', 'turnedProfitable', { value: v, prev }) : result('none', 'short');
  const g1 = growthOf(v, prev, 1);
  const g3 = isNum(prev3) && prev3 > 0 ? growthOf(v, prev3, 3) : null;
  const params = { g1: round(g1, 1), ...(g3 !== null ? { g3: round(g3, 1) } : {}) };
  if (g1 >= 5 && (g3 === null || g3 >= 0)) return result('good', 'growth', params);
  const weak = profit ? g1 <= -15 && g3 !== null && g3 < 0 : g1 <= -5 || (g1 < 0 && g3 !== null && g3 < 0);
  return result(weak ? 'weak' : 'soso', 'growth', params);
}

function baseGrowthRule(rule: Extract<Rule, { kind: 'baseGrowth' }>, input: VerdictInput): VerdictResult {
  const line = lineOf(rule.base, input);
  const last = line?.pts.filter((p) => isNum(p.value)).at(-1);
  if (!line || !last || !isNum(last.value)) return result('none', 'noData');
  if (last.value <= 0) return result('weak', 'loss', { value: last.value });
  const then = valueBack(line, last.end, rule.years);
  if (!isNum(then)) return result('none', 'short');
  if (then <= 0) return result('good', 'turnedProfitable', { value: last.value, prev: then });
  const g = growthOf(last.value, then, rule.years);
  return { ...result(band(g, rule.good, rule.weak), 'growthLevel', { value: round(g, 1) }), basis: { kind: line.kind, label: line.label(last.end) } };
}

function levelRule(rule: Extract<Rule, { kind: 'level' }>, line: Line, last: Pt & { value: number }): VerdictResult {
  const v = last.value;
  if (rule.floor !== undefined && v < rule.floor) return result('weak', 'floor', { value: round(v), floor: rule.floor });
  let verdict: Verdict = band(v, rule.good, rule.weak);
  let reason: VerdictReason = 'level';
  const params: VerdictResult['params'] = { value: round(v), good: rule.good, weak: rule.weak };
  if (verdict === 'weak') {
    const prev = valueBack(line, last.end, 1);
    if (!isNum(prev) || band(prev, rule.good, rule.weak) !== 'weak') {
      verdict = 'soso';
      reason = 'weakOnlyNow';
      if (isNum(prev)) params.prev = round(prev);
    }
  }
  if (rule.trend) {
    const history = [1, 2, 3, 4, 5].map((y) => valueBack(line, last.end, y)).filter(isNum);
    if (history.length >= 3) {
      const m = median(history);
      if (v < m - 3 && verdict !== 'weak') return result(down(verdict), 'belowMedian', { ...params, median: round(m) });
    }
  }
  return result(verdict, reason, params);
}

function historyRule(rule: Extract<Rule, { kind: 'history' }>, line: Line, last: Pt & { value: number }): VerdictResult {
  const history = Array.from({ length: rule.years }, (_, i) => valueBack(line, last.end, i + 1)).filter(isNum);
  if (history.length < 2) return result('none', 'short');
  const v = last.value;
  const m = median(history);
  if (rule.mode === 'pointsUnder' && v < 0) return result('weak', 'history', { value: round(v), median: round(m) });
  const gap = (x: number) => (rule.mode === 'pointsUnder' ? m - x : rule.mode === 'pointsOver' ? x - m : m > 0 ? (x / m - 1) * 100 : 0);
  const diff = gap(v);
  const params = { value: round(v), median: round(m), diff: round(diff, 1) };
  const verdict = band(diff, rule.good, rule.weak);
  // weak needs the year before off its median too: one odd year is so-so
  const prev = valueBack(line, last.end, 1);
  if (verdict === 'weak' && (!isNum(prev) || band(gap(prev), rule.good, rule.weak) !== 'weak')) return result('soso', 'weakOnlyNow', params);
  return result(verdict, 'history', params);
}

/** the 3 yearly sums of two rows at the same dates (the newest and 1 and 2 years back), null when one is missing */
function sums3(input: VerdictInput, end: string, parts: (at: (key: string) => number | null) => [number | null, number | null]): [number, number] | null {
  let a = 0;
  let b = 0;
  for (const years of [0, 1, 2]) {
    const at = (key: string): number | null => {
      const line = lineOf(key, input);
      if (!line) return null;
      return years === 0 ? line.pts.find((p) => p.end === end)?.value ?? null : valueBack(line, end, years);
    };
    const [x, y] = parts(at);
    if (!isNum(x) || !isNum(y)) return null;
    a += x;
    b += y;
  }
  return [a, b];
}

function sum3Rule(rule: Extract<Rule, { kind: 'sum3' }>, line: Line, last: Pt, input: VerdictInput): VerdictResult {
  if (rule.of === 'cashConversion') {
    const s = sums3(input, last.end, (at) => [at('ocf'), at('netIncome')]);
    if (!s) return last.nm ? nmVerdict(last.nm, input) : isNum(last.value) ? result(band(last.value, rule.good, rule.weak), 'level', { value: round(last.value) }) : result('none', 'noData');
    const [ocf, ni] = s;
    if (ni <= 0) return ocf > 0 ? result('soso', 'lossCashPositive') : result('weak', 'loss');
    const r = ocf / ni;
    return result(band(r, rule.good, rule.weak), 'sum3', { value: round(r) });
  }
  const s = sums3(input, last.end, (at) => [shareholderReturn(at('dividendsPaid'), at('shareRepurchase')), minus(at('ocf'), at('capex'))]);
  if (!s) return last.nm ? nmVerdict(last.nm, input) : isNum(last.value) ? result(band(last.value, rule.good, rule.weak), 'level', { value: round(last.value) }) : result('none', 'noData');
  const [paid, fcf] = s;
  if (paid <= 0) return result('none', 'noPayout');
  if (fcf <= 0) return result('weak', 'payoutNoFcf');
  const r = (paid / fcf) * 100;
  return result(band(r, rule.good, rule.weak), 'sum3', { value: round(r, 1) });
}

/** the verdict of row `key` of a company */
export function verdictOf(key: string, input: VerdictInput): VerdictResult {
  const pd = input.annual ?? input.quarterly;
  if (!pd) return result('none', 'noData');
  const rule = ruleOf(key, pd.industry);
  if (!rule) return result('none', 'noRule');
  if (rule.kind === 'none') return result('none', 'noRule', { why: rule.why satisfies NoneWhy });
  if (rule.kind === 'baseGrowth') return baseGrowthRule(rule, input);
  const line = lineOf(key, input);
  const last = line?.pts.at(-1);
  if (!line || !last) return result('none', 'noData');
  const newest = newestEnd(input);
  if (newest && days(last.end, newest) > STALE_DAYS) return result('none', 'stale');
  const basis = { kind: line.kind, label: line.label(last.end) };
  const judged = ((): VerdictResult => {
    if (last.warn) return result('none', 'revenueCheck');
    if (rule.kind === 'sum3') return sum3Rule(rule, line, last, input);
    if (last.nm) return nmVerdict(last.nm, input);
    if (!isNum(last.value)) return result('none', 'noData');
    const at = last as Pt & { value: number };
    switch (rule.kind) {
      case 'growth': return growthRule(line, at, rule.profit);
      case 'level': return levelRule(rule, line, at);
      case 'history': return historyRule(rule, line, at);
      case 'netDebt': {
        if (at.value <= 0) return result('good', 'netCash', { value: at.value });
        const ratio = verdictOf('netDebtToEbitda', input);
        return result(ratio.verdict, 'netDebtRatio', { ...(isNum(ratio.params.value) ? { ratio: ratio.params.value } : {}) });
      }
      case 'equity': return at.value <= 0 ? result('soso', 'negativeEquity', { value: at.value }) : result('none', 'noRule', { why: 'balanceLine' });
      case 'shares': {
        const prev = valueBack(line, at.end, 1);
        if (!isNum(prev) || prev <= 0) return result('none', 'short');
        const g = growthOf(at.value, prev, 1);
        return result(band(g, rule.good, rule.weak), 'shareChange', { value: round(g, 1) });
      }
    }
  })();
  return { ...judged, basis };
}
