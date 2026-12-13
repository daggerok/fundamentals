/// <reference lib="esnext" />
// The rule of each row for its verdict: good, so-so, weak, or no verdict (owner 2026-12-04: "chart line in the theme
// colour if good, yellow if so so, red if not good"; plan reports/2026-12-04-fundamentals-verdicts-plan.md, Fable
// financial architect, thresholds calibrated on the 267 cached companies). Pure data: app/verdict.ts applies it.
// Absolute levels for returns, safety and cash quality; the company's own history for gross margin and working capital
// days; lower margin floors for low-margin industries; no peer percentiles (most cached industries hold 3-6 companies)
import type { Industry, IndustryKind } from './industry';

/**
 * - growth: an amount that should grow; g1 = the trailing year against the one before, g3 = 3-year compound growth;
 *   `profit` amounts must also be above zero (a loss is weak at once)
 * - baseGrowth: a growth row (YoY, CAGR) judged on its level, computed from the line of `base` over `years`
 * - level: a ratio judged on its level, `good` and `weak` the bounds (higher is better when good > weak); `floor` makes
 *   it weak at once, otherwise weak needs the year before to be weak too; `trend` lowers it one step when it sits more
 *   than 3 points under its 5-year median
 * - history: the latest against the company's own median of the `years` years before it: `pointsUnder` (a margin that
 *   should not fall), `pointsOver` (a ratio that should not rise), `shareOver` in percent (days)
 * - sum3: a ratio of sums over 3 years, so one odd year does not decide it (cash conversion, payout)
 * - netDebt: net cash is good, else the verdict of net debt to EBITDA
 * - equity: below zero is so-so (buybacks: ABBV), else no verdict
 * - none: no verdict, the reason says why (spending, raw balance lines: they mean something only in ratios)
 */
export type Rule =
  | { kind: 'growth'; profit: boolean }
  | { kind: 'baseGrowth'; base: string; years: 1 | 3 | 5; good: number; weak: number }
  | { kind: 'level'; good: number; weak: number; floor?: number; trend?: boolean }
  | { kind: 'history'; years: 3 | 5; mode: 'pointsUnder' | 'pointsOver' | 'shareOver'; good: number; weak: number }
  | { kind: 'sum3'; of: 'cashConversion' | 'payoutFcf'; good: number; weak: number }
  | { kind: 'netDebt' }
  | { kind: 'equity' }
  | { kind: 'shares'; good: number; weak: number }
  | { kind: 'none'; why: NoneWhy };

/** why a row has no verdict by design */
export type NoneWhy = 'spending' | 'balanceLine' | 'judgedElsewhere' | 'industry';

const growth = (profit: boolean): Rule => ({ kind: 'growth', profit });
const level = (good: number, weak: number, more: { floor?: number; trend?: boolean } = {}): Rule => ({ kind: 'level', good, weak, ...more });
const none = (why: NoneWhy): Rule => ({ kind: 'none', why });

/** an industrial company */
export const RULES: Record<string, Rule> = {
  // amounts that should grow
  revenue: growth(false),
  revenuePerShare: growth(false),
  grossProfit: growth(true),
  operatingIncome: growth(true),
  ebitda: growth(true),
  netIncome: growth(true),
  epsDiluted: growth(true),
  epsBasic: growth(true),
  ocf: growth(true),
  fcf: growth(true),
  fcfAfterSbc: growth(true),
  fcfPerShare: growth(true),
  // growth rows on their level
  revenueGrowth: { kind: 'baseGrowth', base: 'revenue', years: 1, good: 5, weak: 0 },
  netIncomeGrowth: { kind: 'baseGrowth', base: 'netIncome', years: 1, good: 5, weak: -10 },
  revenueCagr3: { kind: 'baseGrowth', base: 'revenue', years: 3, good: 7, weak: 2 },
  revenueCagr5: { kind: 'baseGrowth', base: 'revenue', years: 5, good: 7, weak: 2 },
  netIncomeCagr3: { kind: 'baseGrowth', base: 'netIncome', years: 3, good: 7, weak: 0 },
  netIncomeCagr5: { kind: 'baseGrowth', base: 'netIncome', years: 5, good: 7, weak: 0 },
  // margins and returns
  grossMargin: { kind: 'history', years: 5, mode: 'pointsUnder', good: 1, weak: 3 },
  opMargin: level(15, 5, { trend: true }),
  netMargin: level(10, 3, { trend: true }),
  fcfMargin: level(10, 0),
  roe: level(15, 8),
  roa: level(7, 3),
  // safety
  debtToEquity: level(0.5, 1.5),
  netDebtToEbitda: level(1.5, 3),
  netDebt: { kind: 'netDebt' },
  interestCoverage: level(8, 3, { floor: 1.5 }),
  currentRatio: level(1.2, 0.8),
  equity: { kind: 'equity' },
  // cash quality
  cashConversion: { kind: 'sum3', of: 'cashConversion', good: 1, weak: 0.7 },
  payoutFcf: { kind: 'sum3', of: 'payoutFcf', good: 90, weak: 120 },
  dividendFcfPayout: level(60, 100),
  earningsPayout: level(60, 100),
  dividendFfoPayout: level(80, 100),
  dividendCashGrowth: { kind: 'baseGrowth', base: 'dividendsPaid', years: 1, good: 5, weak: 0 },
  // working capital days against their own 3-year median: up to 5% over is good, over 20% weak
  dso: { kind: 'history', years: 3, mode: 'shareOver', good: 5, weak: 20 },
  dio: { kind: 'history', years: 3, mode: 'shareOver', good: 5, weak: 20 },
  // shareholders: the share count should not grow
  dilution: level(0.5, 3),
  sharesOut: { kind: 'shares', good: 0.5, weak: 3 },
  dilutedShares: { kind: 'shares', good: 0.5, weak: 3 },
  // no verdict
  costOfRevenue: none('spending'),
  rnd: none('spending'),
  sga: none('spending'),
  capex: none('spending'),
  depreciation: none('spending'),
  interestExpense: none('judgedElsewhere'),
  sbc: none('judgedElsewhere'),
  dividendsPaid: none('judgedElsewhere'),
  dividendPerShare: none('judgedElsewhere'),
  shareRepurchase: none('judgedElsewhere'),
  dpo: none('judgedElsewhere'),
  assets: none('balanceLine'),
  currentAssets: none('balanceLine'),
  cash: none('balanceLine'),
  receivables: none('balanceLine'),
  inventory: none('balanceLine'),
  ppe: none('balanceLine'),
  goodwill: none('balanceLine'),
  intangibles: none('balanceLine'),
  liabilities: none('balanceLine'),
  currentLiabilities: none('balanceLine'),
  payables: none('balanceLine'),
  shortTermDebt: none('balanceLine'),
  longTermDebt: none('balanceLine'),
  // industry rows (their own industries override below; an industrial company never shows them)
  netInterestIncome: growth(false),
  noninterestIncome: growth(false),
  loans: growth(false),
  deposits: growth(false),
  provisionForCreditLosses: none('judgedElsewhere'),
  noninterestExpense: none('spending'),
  efficiencyRatio: level(60, 70),
  loansToDeposits: level(90, 100),
  premiumsEarned: growth(false),
  netInvestmentIncome: growth(false),
  benefitsAndClaims: none('spending'),
  benefitsLossesAndExpenses: none('spending'),
  lossRatio: { kind: 'history', years: 5, mode: 'pointsOver', good: 2, weak: 5 },
  gainOnSaleOfRealEstate: none('judgedElsewhere'),
  ffo: growth(true),
  ffoPerShare: growth(true),
  realEstateAssets: none('balanceLine'),
};

/** the industries' own rules over RULES (kept small: only what differs) */
export const INDUSTRY_RULES: Record<Industry, Record<string, Rule>> = {
  bank: {
    roa: level(1, 0.5),
    roe: level(12, 8),
    debtToEquity: none('industry'),
    netMargin: none('industry'),
  },
  insurer: {
    roe: level(12, 8),
    roa: none('industry'),
  },
  // depreciation makes the earnings of a REIT say little: FFO is its measure
  reit: {
    roe: none('industry'),
    roa: none('industry'),
    netMargin: none('industry'),
    netIncome: none('industry'),
    epsDiluted: none('industry'),
    epsBasic: none('industry'),
    netIncomeGrowth: none('industry'),
    netIncomeCagr3: none('industry'),
    netIncomeCagr5: none('industry'),
    debtToEquity: level(1, 1.5),
    netDebtToEbitda: level(4.5, 6),
    interestCoverage: level(4, 2, { floor: 1.5 }),
    dilution: level(3, 7),
    sharesOut: { kind: 'shares', good: 3, weak: 7 },
    dilutedShares: { kind: 'shares', good: 3, weak: 7 },
  },
  // free cash flow is negative by design (the company header says so)
  utility: {
    debtToEquity: level(1, 1.5),
    netDebtToEbitda: level(4.5, 6),
    interestCoverage: level(4, 2, { floor: 1.5 }),
    roe: level(10, 7),
    roa: level(3, 1.5),
    fcf: none('industry'),
    fcfMargin: none('industry'),
    fcfPerShare: none('industry'),
    fcfAfterSbc: none('industry'),
    payoutFcf: none('industry'),
    currentRatio: none('industry'),
  },
};

/** SIC codes of thin-margin businesses: trade, airlines, construction, cars (Costco and Walmart are not weak at 3%) */
export const LOW_MARGIN_SIC: ReadonlyArray<readonly [number, number]> = [[5000, 5999], [4500, 4599], [1500, 1799], [3711, 3711]];
export const isLowMargin = (sic: number | undefined): boolean => sic !== undefined && LOW_MARGIN_SIC.some(([from, to]) => sic >= from && sic <= to);

const LOW_MARGIN_RULES: Record<string, Rule> = {
  opMargin: level(5, 2, { trend: true }),
  netMargin: level(3, 1, { trend: true }),
};

/** the rule of a row for a company of this industry; undefined for a row without one (a test keeps every row covered) */
export function ruleOf(key: string, industry: IndustryKind): Rule | undefined {
  if (industry.kind) return INDUSTRY_RULES[industry.kind][key] ?? RULES[key];
  if (isLowMargin(industry.sic)) return LOW_MARGIN_RULES[key] ?? RULES[key];
  return RULES[key];
}
