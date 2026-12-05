/// <reference lib="esnext" />
// The verdict of the company (owner 2026-12-04: "as an investor should easily and clearly have a vision if that stock is
// good or not or so so but have some problems in some areas"; plan reports/2026-12-04-fundamentals-verdicts-plan.md):
// five areas an investor reads (growth, profitability, cash flow, balance sheet, shareholders), each judged on its 2 or 3
// lead rows only (else revenue would vote five times through its YoY and CAGR rows), then the company on the areas.
// Points: good 2, so-so 1, weak 0, no verdict left out. An area or the company: 1.5 and up good, 0.9 and up so-so, below
// weak; a hard floor (a loss, interest covered under 1.5x) keeps its area at so-so at best; one weak area keeps the
// company at so-so at best, two weak areas (or a weak balance sheet with a weak cash flow) make it weak; fewer than 3
// areas with a verdict is no verdict. Business quality only: there is no price in the data. Pure rules over the verdicts
// of app/verdict.ts
import type { Industry } from './industry';
import type { Verdict, VerdictResult } from './verdict';

export type Area = 'growth' | 'profitability' | 'cash' | 'balance' | 'shareholders';
export const AREAS: readonly Area[] = ['growth', 'profitability', 'cash', 'balance', 'shareholders'];
export const AREA_WEIGHT: Record<Area, number> = { growth: 25, profitability: 30, cash: 20, balance: 20, shareholders: 5 };

type Leads = Record<Area, string[]>;
/** the lead rows of each area by industry; an area without rows is not judged for that industry */
export const LEADS: Record<Industry | 'industrial', Leads> = {
  industrial: {
    growth: ['revenue', 'epsDiluted', 'fcfPerShare'],
    profitability: ['opMargin', 'netMargin', 'roe'],
    cash: ['cashConversion', 'fcfMargin', 'fcfAfterSbc'],
    balance: ['netDebtToEbitda', 'interestCoverage', 'currentRatio'],
    shareholders: ['dilution', 'payoutFcf'],
  },
  bank: { growth: ['revenue', 'epsDiluted'], profitability: ['roe', 'roa', 'efficiencyRatio'], cash: [], balance: ['loansToDeposits'], shareholders: ['dilution'] },
  insurer: { growth: ['revenue', 'epsDiluted'], profitability: ['roe', 'lossRatio'], cash: [], balance: [], shareholders: ['dilution'] },
  reit: { growth: ['revenue', 'ffoPerShare'], profitability: ['opMargin', 'ffo'], cash: [], balance: ['debtToEquity', 'netDebtToEbitda', 'interestCoverage'], shareholders: ['dilution'] },
  utility: { growth: ['revenue', 'epsDiluted'], profitability: ['opMargin', 'netMargin', 'roe'], cash: ['cashConversion'], balance: ['netDebtToEbitda', 'interestCoverage'], shareholders: ['dilution'] },
};

const POINTS: Record<Exclude<Verdict, 'none'>, number> = { good: 2, soso: 1, weak: 0 };
const fromPoints = (p: number): Exclude<Verdict, 'none'> => (p >= 1.5 ? 'good' : p >= 0.9 ? 'soso' : 'weak');
/** the reasons that are hard floors: their area is so-so at best */
const FLOORS = new Set(['loss', 'floor', 'payoutNoFcf', 'negativeEbitda']);

/** a lead row and its verdict */
export type Lead = { key: string; result: VerdictResult };
export type AreaScore = {
  area: Area;
  verdict: Verdict;
  leads: Lead[];
  /** the worst lead row (weak first, then so-so): where a click on the area goes, what its problem line names */
  worst?: Lead;
};
export type Scorecard = { verdict: Verdict; areas: AreaScore[]; problems: AreaScore[] };

const rank = (v: Verdict) => (v === 'weak' ? 0 : v === 'soso' ? 1 : v === 'good' ? 2 : 3);

export function areaScore(area: Area, leads: Lead[]): AreaScore {
  const judged = leads.filter((l) => l.result.verdict !== 'none');
  const worst = [...judged].sort((a, b) => rank(a.result.verdict) - rank(b.result.verdict))[0];
  if (!judged.length) return { area, verdict: 'none', leads };
  const points = judged.reduce((sum, l) => sum + POINTS[l.result.verdict as Exclude<Verdict, 'none'>], 0) / judged.length;
  let verdict: Verdict = fromPoints(points);
  if (verdict === 'good' && judged.some((l) => FLOORS.has(l.result.reason))) verdict = 'soso';
  return { area, verdict, leads, ...(worst && worst.result.verdict !== 'good' ? { worst } : {}) };
}

/** the scorecard of a company of `industry` (null: industrial) from the verdict of each of its rows */
export function scorecard(industry: Industry | null | undefined, verdictFor: (key: string) => VerdictResult): Scorecard {
  const leads = LEADS[industry ?? 'industrial'];
  const areas = AREAS.filter((a) => leads[a].length).map((a) => areaScore(a, leads[a].map((key) => ({ key, result: verdictFor(key) }))));
  const judged = areas.filter((a) => a.verdict !== 'none');
  // the areas with a problem, the weakest first, then by weight
  const problems = judged.filter((a) => a.verdict !== 'good').sort((a, b) => rank(a.verdict) - rank(b.verdict) || AREA_WEIGHT[b.area] - AREA_WEIGHT[a.area]);
  if (judged.length < 3) return { verdict: 'none', areas, problems };
  const weight = judged.reduce((sum, a) => sum + AREA_WEIGHT[a.area], 0);
  const points = judged.reduce((sum, a) => sum + POINTS[a.verdict as Exclude<Verdict, 'none'>] * AREA_WEIGHT[a.area], 0) / weight;
  let verdict: Verdict = fromPoints(points);
  const weak = judged.filter((a) => a.verdict === 'weak').map((a) => a.area);
  if (weak.length >= 2 || (weak.includes('balance') && weak.includes('cash'))) verdict = 'weak';
  else if (weak.length === 1 && verdict === 'good') verdict = 'soso';
  return { verdict, areas, problems };
}

/** stars and n/all of a set of charts (owner 2026-12-04: "for all sections in total *** (3 stars) as well as for each
 * and individual panels its own", "both stars and numberof/all", like tradingview Oh my Value.pine): a strong chart is 1
 * point, a so-so one half, a weak one 0, a chart without a verdict is not counted; the stars step by 20% like Oh my
 * Value (more than 80% five, ... at most 20% one); the band colours the badge at Stocks' bounds, 70 and 40 */
export type StarScore = { n: number; all: number; pct: number; stars: 1 | 2 | 3 | 4 | 5; band: 'good' | 'soso' | 'weak'; good: number; soso: number; weak: number };

export function starScore(verdicts: ReadonlyArray<Verdict | undefined>): StarScore | null {
  const good = verdicts.filter((v) => v === 'good').length;
  const soso = verdicts.filter((v) => v === 'soso').length;
  const weak = verdicts.filter((v) => v === 'weak').length;
  const all = good + soso + weak;
  if (!all) return null;
  const n = good + soso / 2;
  const pct = Math.round((n / all) * 100);
  const stars = pct > 80 ? 5 : pct > 60 ? 4 : pct > 40 ? 3 : pct > 20 ? 2 : 1;
  const band = pct >= 70 ? 'good' : pct < 40 ? 'weak' : 'soso';
  return { n, all, pct, stars, band, good, soso, weak };
}

/** the meter of an area in the verdict panel: the verdict of each of its lead rows, in the order of LEADS */
export const areaMeter = (a: AreaScore): Verdict[] => a.leads.map((l) => l.result.verdict);

/** the area the verdict panel opens on: the first one with a problem, else the first one; null with no area at all */
export const defaultArea = (sc: Scorecard): Area | null => sc.problems[0]?.area ?? sc.areas[0]?.area ?? null;
