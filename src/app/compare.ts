/// <reference lib="esnext" />
// Compare mode (UI review U24): up to four companies side by side, one metric per chart and per table, one line and one
// row per company. Each company is processed on its own (app/process.ts) and the companies meet on the period labels:
// a fiscal year ("2025") or a fiscal quarter ("2025 Q3") of each company's own calendar, the way statements are
// compared, so Apple's FY2025 (to September) stands next to Microsoft's (to June). Only the periods every company has
// are shown. "Indexed" draws each company's growth from the first shared period, which is 100. Pure, no React;
// ui/CompareView.tsx draws it. fundamentals' own (accounts compares no companies)
import type { Point } from './process';
import { TTM_KEY } from './quarters';

/** how many companies one comparison holds */
export const MAX_COMPARE = 4;

/** one color per company, by its place in the list: the chart colours of index.css (a theme switch recolours them) */
export const COMPARE_COLORS = ['var(--chart-emerald)', 'var(--chart-blue)', 'var(--chart-amber)', 'var(--chart-purple)'] as const;
export const compareColor = (i: number): string => COMPARE_COLORS[((i % COMPARE_COLORS.length) + COMPARE_COLORS.length) % COMPARE_COLORS.length]!;

/** a ticker as SEC writes them (app/url-state.ts): letters and digits, a dot or a dash inside */
const TICKER = /^[A-Z0-9](?:[A-Z0-9.-]{0,9})$/;

/** the companies of the address (`c=AAPL,MSFT`): upper case, valid tickers only, each once, at most four */
export function parseCompare(raw: string | null | undefined): string[] {
  const out: string[] = [];
  for (const part of String(raw ?? '').split(',')) {
    const sym = part.trim().toUpperCase();
    if (TICKER.test(sym) && !out.includes(sym) && out.length < MAX_COMPARE) out.push(sym);
  }
  return out;
}

/** a company added at the end, unless it is there already or the list is full */
export function addCompany(list: readonly string[], sym: string): string[] {
  const s = sym.trim().toUpperCase();
  if (!TICKER.test(s) || list.includes(s) || list.length >= MAX_COMPARE) return [...list];
  return [...list, s];
}

export const removeCompany = (list: readonly string[], sym: string): string[] => list.filter((s) => s !== sym);

/** the period labels every company has among its columns, in the order of the first company (oldest first) */
export function sharedPeriods(columns: ReadonlyArray<readonly string[]>): string[] {
  if (!columns.length) return [];
  const rest = columns.slice(1).map((c) => new Set(c));
  return columns[0]!.filter((label, i, all) => all.indexOf(label) === i && rest.every((s) => s.has(label)));
}

/** the periods a chart draws: quarters only in Q mode (as the section charts, U20), never the TTM sum */
export function chartPeriods(labels: readonly string[], mode: string): string[] {
  return labels.filter((l) => l !== TTM_KEY && (mode !== 'Q' || /\bQ[1-4]$/.test(l)));
}

/** a company's cells on the shared periods: its own cell of each label, an empty one where it has none */
export function alignSeries(series: readonly Point[], labels: readonly string[]): Point[] {
  const byLabel = new Map<string, Point>();
  series.forEach((p) => { if (!byLabel.has(p.label)) byLabel.set(p.label, p); });
  return labels.map((label) => byLabel.get(label) ?? { label, value: null, periodKey: label });
}

/**
 * the cells as growth from the first period, which is 100 (v / first x 100); null when the first value is missing,
 * zero or negative (growth from it has no meaning), so the company draws no indexed line and the view says why
 */
export function indexSeries(points: readonly Point[]): Point[] | null {
  const base = points[0]?.value;
  if (typeof base !== 'number' || !Number.isFinite(base) || base <= 0) return null;
  return points.map((p) => {
    const { nm: _nm, derived: _derived, warn: _warn, src: _src, ...rest } = p;
    return { ...rest, value: typeof p.value === 'number' && Number.isFinite(p.value) ? (p.value / base) * 100 : null };
  });
}

/** the one currency of the companies' money rows, or null when they differ (each row then says its own) */
export function commonCurrency(currencies: ReadonlyArray<string | null | undefined>): string | null {
  const all = new Set(currencies.map((c) => c || 'USD'));
  return all.size === 1 ? Array.from(all)[0]! : null;
}
