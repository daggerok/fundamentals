/// <reference lib="esnext" />
// One switch for the period (owner 2026-12-04: "One group: Annual | Quarters | TTM", "should we have single option
// switcher for all these? and having disabled some if not applicable"): Annual, Quarters, TTM and Interim (6-K) in one
// group, in the navbar for the page and in the big view of a chart for that chart alone (app/overrides.ts). An option
// that does not apply stays in view, switched off, and its tip says why. Pure rules, drawn by ui/PeriodPills.tsx
import type { Mode } from './prefs';
import { isQuarterKey, type QLine } from './quarters';

/** Y annual, Q each quarter, TTM the trailing twelve months at each quarter, I the interim periods of a 6-K filer */
export type Period = 'Y' | 'Q' | 'TTM' | 'I';
export const PERIODS: readonly Period[] = ['Y', 'Q', 'TTM', 'I'];
export const isPeriod = (v: unknown): v is Period => typeof v === 'string' && (PERIODS as readonly string[]).includes(v);

/** the data a period is built from: Quarters and TTM are both the quarterly columns */
export const modeOf = (p: Period): Mode => (p === 'TTM' ? 'Q' : p);

/** the line of the quarterly charts a period picks; Annual and Interim keep the one there was */
export const lineOf = (p: Period, before: QLine): QLine => (p === 'Q' || p === 'TTM' ? p : before);

/** the period of a mode and a line of the quarterly charts */
export const periodOf = (mode: Mode, line: QLine): Period => (mode === 'Q' ? line : mode);

/** why an option cannot be chosen now */
export type PeriodOff = 'no-interim' | 'no-quarterly' | 'table-ttm' | 'compare-ttm' | 'balance-ttm' | 'no-data';

/** what the company files and where the switch is */
export type PeriodScope = {
  /** 6-K reports (app/section-data.ts hasInterimReports) */
  interim: boolean;
  /** 10-Q reports */
  quarterly: boolean;
  /** the Table view: its Q table has a TTM column of its own */
  table?: boolean;
  /** Compare mode draws the quarters, it has no TTM line */
  compare?: boolean;
  /** the big view of one chart: does its TTM line differ from its quarters (a balance has none), has it data in a
   * period; functions, so a period of other data than the page's is derived only when asked */
  chart?: { ownTtm: () => boolean; has: (p: Period) => boolean };
};

export function periodOff(p: Period, s: PeriodScope): PeriodOff | null {
  if (p === 'I' && !s.interim) return 'no-interim';
  if ((p === 'Q' || p === 'TTM') && !s.quarterly) return 'no-quarterly';
  if (p === 'TTM' && s.table) return 'table-ttm';
  if (p === 'TTM' && s.compare) return 'compare-ttm';
  if (p === 'TTM' && s.chart && !s.chart.ownTtm()) return 'balance-ttm';
  if (s.chart && !s.chart.has(p)) return 'no-data';
  return null;
}

/** the option the switch marks: a TTM that does not apply here shows as Quarters, what is drawn then */
export const shownPeriod = (p: Period, s: PeriodScope): Period => (p === 'TTM' && periodOff('TTM', s) ? 'Q' : p);

/** the mode the page draws (owner 2026-12-04: "we should switch out from non available tab"): the chosen one when the
 * company has it, else Annual, so a foreign company (20-F, no 10-Q) never shows empty sections under Quarters; the choice
 * itself stays and comes back with the next company that has it */
export const pageMode = (mode: Mode, s: { interim: boolean; quarterly: boolean }): Mode =>
  (mode === 'Q' && !s.quarterly) || (mode === 'I' && !s.interim) ? 'Y' : mode;

/** the company files 10-Q reports; with no company loaded yet every period is open */
export const hasQuarterlyReports = (forms: readonly string[] | null | undefined): boolean => !forms || forms.includes('10-Q');

/** the TTM line differs from the quarters somewhere: a flow sums 4 quarters, a balance is the same number at each date */
export function hasOwnTtm(series: readonly { periodKey: string; value: unknown }[], ttm: readonly { periodKey: string; value: unknown }[] | undefined): boolean {
  if (!ttm?.some((p) => typeof p.value === 'number')) return false;
  const quarter = new Map(series.filter((p) => isQuarterKey(p.periodKey)).map((p) => [p.periodKey, p.value]));
  return ttm.some((p) => typeof p.value === 'number' && quarter.get(p.periodKey) !== p.value);
}
