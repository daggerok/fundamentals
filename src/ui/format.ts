/// <reference lib="esnext" />
// Every number of the statements one way (UI review U17): money in millions with no decimals from 1,000 M up and one
// fixed decimal below, per share amounts with two, percents with one, ratios with two and an x, share counts in millions
// with one fixed decimal; an ASCII minus, "--" when unknown. The unit is said once, in the section head or the row label,
// never in every cell; the cells draw with tabular figures (.num in index.css)
// copied from accounts src/viewer/ui/format.ts, pattern number format (one tested module for every number on screen)

/** the unit kinds of the metric definitions (SEC in main.tsx) */
export type Unit = '$M' | '$' | '%' | 'x' | '#M';

export const DASH = '--';
const isNum = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
// signDisplay 'negative': no minus on a value that rounds to zero ("-0.0")
const fmt = (digits: number) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: 'negative' });
const fixed0 = fmt(0);
const fixed1 = fmt(1);
const fixed2 = fmt(2);

/** an amount in millions: 383,285 and 1,051; 509.0 and -0.4 below 1,000 M (a value that rounds to 1,000.0 has no decimal) */
export const money = (n: number | null | undefined): string => {
  if (!isNum(n)) return DASH;
  const m = n / 1e6;
  return Math.abs(m) >= 999.95 ? fixed0.format(m) : fixed1.format(m);
};
/** EPS and the other per share amounts: 6.13, -0.25, 5,012.40 */
export const perShare = (n: number | null | undefined): string => (isNum(n) ? fixed2.format(n) : DASH);
/** margins and returns: 44.5% */
export const percent = (n: number | null | undefined): string => (isNum(n) ? `${fixed1.format(n)}%` : DASH);
/** debt to equity and the current ratio: 1.80x */
export const ratio = (n: number | null | undefined): string => (isNum(n) ? `${fixed2.format(n)}x` : DASH);
/** a share count in millions: 3,445.0 */
export const shares = (n: number | null | undefined): string => (isNum(n) ? fixed1.format(n / 1e6) : DASH);

/** a value of a metric by its unit kind */
export const formatValue = (n: number | null | undefined, unit: string): string => {
  switch (unit) {
    case '$M':
      return money(n);
    case '$':
      return perShare(n);
    case '%':
      return percent(n);
    case 'x':
      return ratio(n);
    case '#M':
      return shares(n);
    default:
      return isNum(n) ? String(n) : DASH;
  }
};

/** the one currency of the money rows of a section, stated in its head; null when it has none or they differ */
export const sectionCurrency = (currencies: ReadonlyArray<string | null | undefined>): string | null => {
  const all = new Set(currencies.map((c) => c || 'USD'));
  return all.size === 1 ? [...all][0]! : null;
};

/**
 * the unit after a metric name, only where the cells and the section head do not say it: a money row in millions of
 * another currency than the head's ("TWD M"), a per share amount ("USD"), a share count ("M"); percents and ratios
 * carry their sign in the cell
 */
export const rowUnit = (unit: string, currency: string | null | undefined, headCurrency: string | null): string => {
  const cur = currency || 'USD';
  switch (unit) {
    case '$M':
      return headCurrency === cur ? '' : `${cur} M`;
    case '$':
      return cur;
    case '#M':
      return 'M';
    default:
      return '';
  }
};
