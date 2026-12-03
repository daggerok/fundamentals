/// <reference lib="esnext" />
// The columns of Q mode and the trailing figures built on them (financial review F6, F10; UI review U20). Column keys:
// a quarter is its end date (`2026-06-27`, Q4 included), a fiscal year `${end}|FY`, the trailing twelve months TTM_KEY.
// The Q4 values themselves come from data-utils.ts (deriveQ4) and concepts.ts (withQ4Eps).

/** The column of the trailing twelve months, after the newest quarter. */
export const TTM_KEY = 'TTM';

const DAY_MS = 86_400_000;
/** Quarter ends of consecutive quarters are 12 to 17 weeks apart (data-utils QUARTER_DAYS). */
const QUARTER_GAP = { min: 70, max: 120 };
/** One fiscal year back: 52 or 53 weeks (data-utils ANNUAL_DAYS). */
const YEAR_GAP = { min: 340, max: 380 };

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;
const within = (days: number, range: { min: number; max: number }) => days >= range.min && days <= range.max;
const endOf = (key: string) => key.split('|')[0]!;

export const isQuarterKey = (key: string): boolean => key !== TTM_KEY && !key.includes('|');
export const isYearKey = (key: string): boolean => key.endsWith('|FY');

/**
 * The 4 quarter columns of the trailing twelve months that end with `key`: the quarter and the three before it, each
 * 12 to 17 weeks after the one before. Null when one is missing (a gap in the filings) or `key` is not a quarter.
 * `quarterKeys` is sorted oldest first.
 */
export function trailingQuarters(quarterKeys: string[], key: string): string[] | null {
  const i = quarterKeys.indexOf(key);
  if (i < 3) return null;
  const four = quarterKeys.slice(i - 3, i + 1);
  for (let j = 1; j < four.length; j++) if (!within(daysBetween(four[j - 1]!, four[j]!), QUARTER_GAP)) return null;
  return four;
}

/** Sum of the trailing quarters, only when every one has a number. */
export function trailingSum(values: unknown[]): number | null {
  if (values.length !== 4 || !values.every((value) => typeof value === 'number' && Number.isFinite(value))) return null;
  return (values as number[]).reduce((sum, value) => sum + value, 0);
}

/**
 * The column one fiscal year before `key` among `keys` (52 or 53 weeks earlier, the nearest to 365 days): the opening
 * balance of the year that ends at `key`. Quarters look among quarters, fiscal years among fiscal years.
 */
export function yearEarlier(keys: string[], key: string): string | undefined {
  return yearsEarlier(keys, key, 1);
}

/**
 * The column `years` fiscal years before `key` (CAGR): its end 365 x years days earlier, 25 days less or 15 more (52 and
 * 53 week years drift), the nearest one. One year is the window of yearEarlier (340 to 380 days).
 */
export function yearsEarlier(keys: string[], key: string, years: number): string | undefined {
  const end = endOf(key);
  const target = 365 * years;
  const range = { min: target - (365 - YEAR_GAP.min), max: target + (YEAR_GAP.max - 365) };
  return keys
    .filter((other) => isYearKey(other) === isYearKey(key) && within(daysBetween(endOf(other), end), range))
    .sort((a, b) => Math.abs(daysBetween(endOf(a), end) - target) - Math.abs(daysBetween(endOf(b), end) - target))[0];
}

/** Average of the opening and the closing balance, null when either is missing. */
export function averageBalance(opening: unknown, closing: unknown): number | null {
  if (typeof opening !== 'number' || typeof closing !== 'number') return null;
  return (opening + closing) / 2;
}

/** The newest quarter column: the TTM column ends there. */
export function newestQuarter(keys: string[]): string | undefined {
  return keys.filter(isQuarterKey).sort().at(-1);
}

/** Q mode charts draw quarters only: a full year (or the TTM sum) on the quarterly line hides the quarterly trend (U20). */
export function chartPoints<T extends { periodKey: string }>(series: T[], mode: string): T[] {
  return mode === 'Q' ? series.filter((point) => isQuarterKey(String(point.periodKey))) : series;
}

/** How a cell value was derived, for its mark: a Q4 as the year minus nine months, a Q4 EPS as net income over shares. */
export type DerivedKind = 'fyMinus9m' | 'perShare';

export function derivedKind(row: { _derivedFrom?: Record<string, unknown> } | undefined): DerivedKind | undefined {
  if (row?._derivedFrom?.fy) return 'fyMinus9m';
  if (row?._derivedFrom?.netIncome) return 'perShare';
  return undefined;
}
