/// <reference lib="esnext" />
// Every number of the statements one way (UI review U17): money in millions with no decimals from 1,000 M up and one
// fixed decimal below, per share amounts with two, percents with one, ratios with two and an x, share counts in millions
// with one fixed decimal; an ASCII minus, "--" when unknown. The unit is said once, in the section head or the row label,
// never in every cell; the cells draw with tabular figures (.num in index.css)
// copied from accounts src/viewer/ui/format.ts, pattern number format (one tested module for every number on screen)
import type { MetricSource } from '../app/process';

/** the unit kinds of the metric definitions (SEC in app/statements.ts) */
export type Unit = '$M' | '$' | '%' | 'x' | '#M' | 'd' | 'idx';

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
/** days (DSO, DIO, DPO): 36.4; the row name says "days" */
export const days = (n: number | null | undefined): string => (isNum(n) ? fixed1.format(n) : DASH);

/** indexed growth of Compare mode (app/compare.ts): the first shared period is 100 */
export const indexed = (n: number | null | undefined): string => (isNum(n) ? fixed1.format(n) : DASH);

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
    case 'd':
      return days(n);
    case 'idx':
      return indexed(n);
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

const SUFFIXES: ReadonlyArray<readonly [number, string]> = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
const short = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, signDisplay: 'never' });

/**
 * a short value for a chart axis, with its unit: $400B, $1.2T, 800M (shares), $6.5, 12.5%, 1.8x; `top` is the largest
 * tick of the axis, so every label of one axis has the same suffix ($0.5B under $1.5B, never 500M). The $ sign only for
 * USD; another currency is named in the chart title. Zero is a bare 0; a minus comes first (-$40B)
 */
export const compact = (n: number, unit: string, currency?: string | null, top: number = Math.abs(n)): string => {
  if (!isNum(n)) return DASH;
  if (n === 0) return '0';
  const sign = n < 0 ? '-' : '';
  const dollar = (currency || 'USD') === 'USD' ? '$' : '';
  switch (unit) {
    case '$M':
    case '#M': {
      const [div, suffix] = SUFFIXES.find(([d]) => Math.abs(top) >= d) ?? [1, ''];
      return `${sign}${unit === '$M' ? dollar : ''}${short.format(n / div)}${suffix}`;
    }
    case '$':
      return `${sign}${dollar}${short.format(n)}`;
    case '%':
      return `${sign}${short.format(n)}%`;
    case 'x':
      return `${sign}${short.format(n)}x`;
    default:
      return `${sign}${short.format(n)}`;
  }
};

/** an ISO time as a UTC stamp: 2026-12-03 12:24 UTC; a bare date stays a date (2026-09-26); "--" when it does not parse */
export const stamp = (iso: string | null | undefined): string => {
  if (!iso) return DASH;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return DASH;
  return `${new Date(time).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
};

/**
 * a read time in the app's language and the visitor's time zone, the As of stamp: Dec 3, 11:14 AM (en), 3 дек., 11:14
 * (ru); "" when it does not parse. Copied from accounts src/viewer/ui/format.ts readTime (one look for As of in both apps)
 */
export const readTime = (iso: string | number | null | undefined, lang: 'en' | 'ru'): string => {
  const time = typeof iso === 'number' ? iso : Date.parse(iso || '');
  if (!Number.isFinite(time)) return '';
  return new Date(time).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** a read time with the year, for a tooltip: Dec 5, 2026, 04:55 AM (en), 5 дек. 2026 г., 04:55 (ru); "" when it does not parse */
export const readDateTime = (iso: string | null | undefined, lang: 'en' | 'ru'): string => {
  const time = Date.parse(iso || '');
  if (!Number.isFinite(time)) return '';
  return new Date(time).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const MONTHS: Record<'en' | 'ru', string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
};

/** the month and day of a date, the fiscal year end of the company header: Sep 26 (en), 26 сен (ru); "--" without one */
export const monthDay = (date: string | null | undefined, lang: 'en' | 'ru'): string => {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(date || '');
  if (!m) return DASH;
  const month = MONTHS[lang][Number(m[1]) - 1];
  const day = Number(m[2]);
  return lang === 'ru' ? `${day} ${month}` : `${month} ${day}`;
};

/** the name of a chart: a money metric of a company that reports in another currency says which */
export function metricTitle(label: string, unit: string, source?: MetricSource): string {
  if ((unit === '$M' || unit === '$') && source?.currency && source.currency !== 'USD') {
    return `${label} (${source.currency})`;
  }
  return label;
}
