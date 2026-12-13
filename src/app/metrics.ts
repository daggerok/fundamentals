/// <reference lib="esnext" />
// The core metrics computed from the statements (financial review F15, F17): pure rules, proc() in app/process.ts feeds them
// the values of a column. A ratio whose denominator is missing has no value; at or below zero it is not meaningful
// (n/m) and `nm` says why. Banks and brokers: the industrial ratios are n/m (isBankFacts).

/** Why a cell shows n/m instead of a number; the tooltip text is `nm.<reason>` of the texts (ui/words.ts). */
export type MetricNm =
  | 'negativeEquity'
  | 'negativeBase'
  | 'cagrSign'
  | 'negativeIncome'
  | 'negativeFcf'
  | 'negativeFfo'
  | 'negativeEbitda'
  | 'noInterest'
  | 'negativeRevenue'
  | 'negativeCost'
  | 'shareScale'
  | 'noDeposits'
  | 'noPremiums'
  | 'bank'
  | 'insurer';

export type Metric = { value: number | null; nm?: MetricNm };

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const NONE: Metric = { value: null };

/** numerator / denominator; null when either is missing, n/m with `reason` when the denominator is zero or negative */
export function over(numerator: unknown, denominator: unknown, reason: MetricNm): Metric {
  if (!isNum(numerator) || !isNum(denominator)) return NONE;
  if (denominator <= 0) return { value: null, nm: reason };
  return { value: numerator / denominator };
}

/**
 * A return on the average of the opening and the closing equity (Y mode ROE, F6). Equity at or below zero at either end
 * is n/m like the closing-balance ratios (F11): ABBV FY2025 equity went from 3,325 to -3,270, the average 27.5 would
 * give an ROE of 15,367%. Without a closing balance, or an opening one for the first year, there is no value.
 */
export function overAverageEquity(numerator: unknown, opening: unknown, closing: unknown): Metric {
  if (!isNum(numerator) || !isNum(closing)) return NONE;
  if (closing <= 0 || (isNum(opening) && opening <= 0)) return { value: null, nm: 'negativeEquity' };
  if (!isNum(opening)) return NONE;
  return { value: numerator / ((opening + closing) / 2) };
}

/** growth over the same period a year earlier as a fraction (0.12 = +12%): current / earlier - 1; n/m when the earlier value is <= 0 */
export function growth(current: unknown, earlier: unknown): Metric {
  if (!isNum(current) || !isNum(earlier)) return NONE;
  if (earlier <= 0) return { value: null, nm: 'negativeBase' };
  return { value: current / earlier - 1 };
}

/**
 * Two share counts this far apart are on different scales, not diluted: MRK FY2011 99,166,567% after a year tagged in
 * thousands, NTRS FY2008 100,436,628%, ALLY FY2015 100,095%. A real jump stays well inside it (the year of an IPO when
 * preferred stock converts: LYFT FY2019 +974%, DASH FY2021 +440%).
 */
export const SHARE_SCALE_JUMP = 20;

/** growth of the diluted share count (dilution): growth, but n/m when one count is 20 times the other (a scale error) */
export function shareGrowth(current: unknown, earlier: unknown): Metric {
  const change = growth(current, earlier);
  if (change.value == null) return change;
  const ratio = change.value + 1;
  return ratio > SHARE_SCALE_JUMP || ratio < 1 / SHARE_SCALE_JUMP ? { value: null, nm: 'shareScale' } : change;
}

/** compound annual growth over `years` as a fraction: (last / first)^(1/years) - 1; n/m when either end is <= 0 */
export function cagr(last: unknown, first: unknown, years: number): Metric {
  if (!isNum(last) || !isNum(first) || !(years > 0)) return NONE;
  if (last <= 0 || first <= 0) return { value: null, nm: 'cagrSign' };
  return { value: (last / first) ** (1 / years) - 1 };
}

/** a minus b, null when either is missing: FCF = operating CF - CapEx, FCF - SBC, net debt = total debt - cash */
export function minus(a: unknown, b: unknown): number | null {
  return isNum(a) && isNum(b) ? a - b : null;
}

/**
 * Net debt = total debt - cash - short-term investments. The investments are subtracted only when the cash line does
 * not hold them already (`cashHoldsInvestments`: CashCashEquivalentsAndShortTermInvestments); when they are not tagged
 * the result is debt minus cash. Null without debt or cash.
 */
export function netDebtOf(debt: unknown, cash: unknown, shortTermInvestments: unknown, cashHoldsInvestments: boolean): number | null {
  const net = minus(debt, cash);
  if (net == null || cashHoldsInvestments || !isNum(shortTermInvestments)) return net;
  return net - shortTermInvestments;
}

/** a plus b, null when either is missing: EBITDA = operating income + D&A */
export function plus(a: unknown, b: unknown): number | null {
  return isNum(a) && isNum(b) ? a + b : null;
}

/**
 * What a company paid its shareholders: dividends + buybacks. A company that pays only one of them tags only that one,
 * so a missing part counts as 0 while the other is tagged; null when neither is.
 */
export function shareholderReturn(dividends: unknown, buybacks: unknown): number | null {
  if (!isNum(dividends) && !isNum(buybacks)) return null;
  return (isNum(dividends) ? dividends : 0) + (isNum(buybacks) ? buybacks : 0);
}

/** days of a flow a balance stands for: balance / flow x days (DSO, DIO, DPO); n/m with `reason` when the flow is <= 0 */
export function daysOf(balance: unknown, flow: unknown, days: number, reason: MetricNm): Metric {
  const ratio = over(balance, flow, reason);
  return ratio.value == null ? ratio : { value: ratio.value * days };
}

/**
 * Funds from operations of a REIT, approximately (F17, the Stocks formula): net income + depreciation and amortization -
 * gains on sale of real estate (a loss adds). The gains are tagged only in a period with sales, so a missing one counts
 * as 0; without net income or depreciation there is no value. Impairments are not added back (NAREIT FFO does).
 */
export function ffoOf(netIncome: unknown, depreciation: unknown, gains: unknown): number | null {
  if (!isNum(netIncome) || !isNum(depreciation)) return null;
  return netIncome + depreciation - (isNum(gains) ? gains : 0);
}

/** a fraction as percent, n/m and null kept */
export function percentOf(metric: Metric): Metric {
  return metric.value == null ? metric : { value: metric.value * 100 };
}

/**
 * Rows that mean nothing for a bank or a broker (F17): interest is its business, not a cost of debt, deposits fund it,
 * it has no inventory or trade receivables, and its operating cash flow moves with trading assets.
 */
export const BANK_NM = new Set([
  'ebitda',
  'interestCoverage',
  'fcfMargin',
  'cashConversion',
  'fcfAfterSbc',
  'payoutFcf',
  'dividendFcfPayout',
  'netDebt',
  'netDebtToEbitda',
  'dso',
  'dio',
  'dpo',
]);

/** One year of a duration fact: 52 or 53 weeks (data-utils ANNUAL_DAYS). */
const ANNUAL = { min: 340, max: 380 };

/**
 * A bank or a broker by the one signal the cache has (no SIC code in it): a positive NoninterestIncome over a full year.
 * Banks report revenue as net interest income plus noninterest income; IDR (a miner) tags a small negative
 * NoninterestIncome in a few 10-Qs only and stays an industrial company. Insurers: isInsurerFacts.
 */
export function isBankFacts(facts: any): boolean {
  return annualRows(facts, 'NoninterestIncome').some((row) => row.val > 0);
}

/** The positive or negative full-year (52 or 53 weeks) rows of one concept in every taxonomy and unit. */
function annualRows(facts: any, concept: string): any[] {
  const out: any[] = [];
  for (const taxonomy of Object.values<any>(facts || {})) {
    const units = taxonomy?.[concept]?.units;
    if (!units) continue;
    for (const rows of Object.values<any>(units)) {
      for (const row of Array.isArray(rows) ? rows : []) {
        if (!isNum(row?.val) || !row.start || !row.end) continue;
        const days = (Date.parse(row.end) - Date.parse(row.start)) / 86_400_000;
        if (days >= ANNUAL.min && days <= ANNUAL.max) out.push(row);
      }
    }
  }
  return out;
}

/**
 * Net premiums earned of at least this share of the revenue of the same filing and year make an insurer: MET 49% to 71%,
 * PRU 42% to 77%, UNH 77% to 91%, KNSL and PLMR above 84% in the refreshed cache; CVS (at most 34%, a pharmacy and a
 * PBM beside its insurer) and AMP (at most 19%) stay industrial.
 */
export const INSURER_PREMIUM_SHARE = 0.5;

/**
 * An insurer by its net premiums earned (PremiumsEarnedNet, the cache has no SIC code): a full year whose premiums are
 * at least INSURER_PREMIUM_SHARE of the largest `revenueConcepts` value the same filing tags for the same year (MET,
 * PRU). A company that books some premiums beside a larger business stays industrial; premiums without any revenue
 * tag in that filing count as an insurer.
 */
export function isInsurerFacts(facts: any, revenueConcepts: string[]): boolean {
  const premiums = annualRows(facts, 'PremiumsEarnedNet').filter((row) => row.val > 0);
  if (!premiums.length) return false;
  const slot = (row: any) => `${row.accn}|${row.start}|${row.end}`;
  const revenue = new Map<string, number>();
  for (const concept of revenueConcepts) {
    for (const row of annualRows(facts, concept)) revenue.set(slot(row), Math.max(revenue.get(slot(row)) ?? -Infinity, row.val));
  }
  return premiums.some((row) => {
    const total = revenue.get(slot(row));
    return total == null || row.val >= total * INSURER_PREMIUM_SHARE;
  });
}

/** Bank (or broker) first, then insurer: the industrial ratios of BANK_NM are n/m for both, the reason says which. */
export function financialKind(facts: any, revenueConcepts: string[]): 'bank' | 'insurer' | null {
  if (isBankFacts(facts)) return 'bank';
  return isInsurerFacts(facts, revenueConcepts) ? 'insurer' : null;
}
