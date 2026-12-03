/// <reference lib="esnext" />
// A statement section as CSV (UI review step 3: CSV export of a section): exactly the rows and the period columns of its
// table, one line per period, oldest first, one column per row of the table. The values are plain numbers (no thousands
// separator, no rounding): money and share counts in millions as on the screen, per share amounts, percents, ratios and
// days as they are; the unit is in the column header ("Revenue (USD, millions)"). A value that is not meaningful (n/m)
// and a derived one (Q4 as the year less nine months) are said in the Notes column of their period, n/m cells empty.
// The clipboard gets the same table tab-separated (sectionTsv): Google Sheets and Excel split a pasted text into columns
// only at tabs, a pasted CSV lands in one column. The file stays CSV.
// Pure: the words come from the caller (ui/SectionExport.tsx), so the file reads in the language of the screen.
// fundamentals' own; the cell quoting is the one of accounts app/watchlist.ts watchlistCsv

import type { Point } from './process';

/** one row of the section's table: its name on the screen, its unit kind (ui/format.ts) and currency, its cells */
export type CsvRow = { label: string; unit: string; currency: string | null | undefined; series: readonly Point[] };
/** one period column: its key (an end date first) and its header on the screen */
export type CsvPeriod = { key: string; label: string };
export type CsvWords = {
  period: string;
  periodEnd: string;
  notes: string;
  /** the unit after a row name: "USD, millions", "%" */
  unitOf: (unit: string, currency: string) => string;
  /** "n/m" and why a cell has no number */
  nm: string;
  nmWhy: (reason: string) => string;
  /** how a derived value was found */
  derivedHow: (kind: string) => string;
};

/** a cell of the file: quoted when it holds a comma, a quote or a line break (RFC 4180) */
export const csvCell = (v: string): string => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** the number of a cell: millions for money and share counts, as the screen shows them; empty when there is none */
export function csvValue(n: number | null | undefined, unit: string): string {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  const v = unit === '$M' || unit === '#M' ? n / 1e6 : n;
  // 15 significant digits drop the float noise of the division (0.30000000000000004), never a real digit of a filing
  return String(Number(v.toPrecision(15)));
}

/** the end date of a period column (`2026-06-27`, `2026-06-27|FY`, `2026-06-27|2026-01-01`); TTM has none */
const endOf = (key: string): string => (/^\d{4}-\d{2}-\d{2}/.exec(key)?.[0] ?? '');

/** the notes of one period: the n/m cells by reason, then the derived ones by how, each with the rows it holds */
function notesOf(rows: readonly CsvRow[], col: number, w: CsvWords): string {
  const groups = new Map<string, string[]>();
  const add = (text: string, label: string) => groups.set(text, [...(groups.get(text) ?? []), label]);
  rows.forEach((r) => {
    const d = r.series[col];
    if (d?.nm) add(`${w.nm}: ${w.nmWhy(d.nm)}`, r.label);
  });
  rows.forEach((r) => {
    const d = r.series[col];
    if (d?.derived && d.value != null && !d.nm) add(w.derivedHow(d.derived), r.label);
  });
  return Array.from(groups.entries()).map(([text, labels]) => `${labels.join(', ')} (${text})`).join('; ');
}

/** the cells of the table: a header line, then one line per period column */
export function sectionTable(rows: readonly CsvRow[], periods: readonly CsvPeriod[], w: CsvWords): string[][] {
  const head = [w.period, w.periodEnd, ...rows.map((r) => {
    const unit = w.unitOf(r.unit, r.currency || 'USD');
    return unit ? `${r.label} (${unit})` : r.label;
  }), w.notes];
  const lines = periods.map((p, col) => [
    p.label,
    endOf(p.key),
    ...rows.map((r) => (r.series[col]?.nm ? '' : csvValue(r.series[col]?.value, r.unit))),
    notesOf(rows, col, w),
  ]);
  return [head, ...lines];
}

/** the file: a header line, then one line per period column; every line ends with a line break */
export function sectionCsv(rows: readonly CsvRow[], periods: readonly CsvPeriod[], w: CsvWords): string {
  return sectionTable(rows, periods, w).map((cells) => cells.map(csvCell).join(',')).join('\n') + '\n';
}

/** a cell of the clipboard text: a tab or a line break inside it becomes a space, nothing is quoted */
export const tsvCell = (v: string): string => v.replace(/[\t\r\n]+/g, ' ');

/** the clipboard text: the same table tab-separated, so a spreadsheet pastes it as columns */
export function sectionTsv(rows: readonly CsvRow[], periods: readonly CsvPeriod[], w: CsvWords): string {
  return sectionTable(rows, periods, w).map((cells) => cells.map(tsvCell).join('\t')).join('\n') + '\n';
}

/** the file name: `AAPL-income-Y.csv`; the section is the last part of its key (`section.income`) */
export function csvFileName(ticker: string, sectionKey: string, mode: string): string {
  const section = sectionKey.split('.').pop() || 'section';
  const sym = ticker.toUpperCase().replace(/[^A-Z0-9.-]+/g, '') || 'company';
  return `${sym}-${section}-${mode}.csv`;
}
