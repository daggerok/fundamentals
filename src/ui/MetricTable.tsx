/// <reference lib="esnext" />
// The rows of a section as a table (moved out of main.tsx, UI review U34): the metric names pinned on the left, the
// periods oldest first, the box opened at its right end (ui/TableBox.tsx). The pinned column is sized so the periods
// next to it show whole (app/table-fit.ts): at 390 px a period half under the names read "…,345". The fit is measured
// and written straight to the table, without a React render, after every draw, on a width change of the box, on a text
// size step and once the font arrived. The period row stays in view while the rows scroll under it (U16): the box is
// as tall as the page shows between the navbar and the footer (ui/TableBox.tsx) and the head sticks to its top, the corner cell to both
// edges. Table semantics (U19): the periods are column headers, the metric names row headers, the caption (read, not
// shown) names the section, the company and the unit. On paper the newest PRINT_COLUMNS periods are printed, the older
// columns are marked `data-print-old` (hidden by index.css in print) and a line under the table says so (app/print.ts).
// Q mode (owner 2026-12-03): the fiscal year and TTM columns between the quarters are tinted in the palette's soft colour
// with a bolder head, so they read as totals (index.css .col-total); a derived cell keeps its number exactly where its
// neighbours have theirs, dotted underneath with the tooltip that says how it was built; the last column keeps the same
// gap to the box edge as the names on the left
import * as React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { t } from '../app/i18n';
import { textScale } from '../app/prefs';
import { printFrom } from '../app/print';
import type { MetricSource, Processed } from '../app/process';
import { isYearKey, TTM_KEY } from '../app/quarters';
import { endScrollLeft } from '../app/scroll-end';
import { tableFit } from '../app/table-fit';
import { ColumnHelp, metricAsk } from './ColumnHelp';
import { formatValue, rowUnit } from './format';
import type { ShownMetric } from './rows';
import { TableBox } from './TableBox';
import { VerdictMark } from './VerdictMark';
import { derivedText, notMeaningfulText, revenueWarnText } from './words';

// the sizes follow the text size of Settings through --scale (app/prefs.ts applyTextScale)
const FS = 'calc(14px * var(--scale, 1))';
const HEAD_FS = 'calc(11px * var(--scale, 1))';
const CELL_PY = 'calc(10px * var(--scale, 1))';
const MUTED = 'text-slate-500 dark:text-slate-400';
const INK = 'text-slate-800 dark:text-slate-100';

/** Text of a ratio cell that has no number because the ratio is not meaningful there; the tooltip says why. */
function NotMeaningfulMark({ reason }: { reason: string }) {
  const why = notMeaningfulText(reason);
  return (
    <span className="cursor-help underline decoration-dotted" title={why} aria-label={why}>
      {t('n/m')}
    </span>
  );
}

/**
 * The number of a cell no filing reports for its own period (a Q4 as the year minus nine months, a Q4 EPS), dotted
 * underneath, the tooltip says how. A mark beside the number (the Δ above it before, owner 2026-12-03: it "looks
 * misaligned") read as part of the column to its left; the underline moves nothing
 */
function DerivedValue({ kind, children }: { kind: string; children: React.ReactNode }) {
  return (
    <span className="cursor-help underline decoration-slate-400 decoration-dotted underline-offset-[3px] dark:decoration-slate-500" title={derivedText(kind)} data-derived={kind}>
      {children}
    </span>
  );
}

/** a column of totals among the quarters of Q mode: a fiscal year or the TTM */
const isTotal = (pk: string): boolean => pk === TTM_KEY || isYearKey(pk);
/** the last column ends as far from the box edge as the names start on the left (px-4) */
const cellX = (j: number, count: number): string => (j === count - 1 ? 'pl-3 pr-4' : 'px-3');

/** Warning mark of a revenue cell: the value may not be the total (F1, F2), the tooltip says why. */
function RevenueWarn({ warn, unit, source }: { warn: NonNullable<ShownMetric['series'][number]['warn']>; unit: string; source?: MetricSource }) {
  const lines = [
    ...(warn.check ? [revenueWarnText(warn.check)] : []),
    ...warn.otherTags.map((tag) => `${t('Another revenue tag of the same filing')}: ${tag.concept} = ${formatValue(tag.val, unit)} ${rowUnit(unit, source?.currency, null)}`),
  ];
  return (
    <span className="absolute right-0.5 top-0 cursor-help text-[10px] text-amber-500" title={lines.join('\n')} aria-label={lines.join('. ')}>
      ⚠
    </span>
  );
}

/** lays the table out for its box: natural widths first, then the fit of app/table-fit.ts when it scrolls sideways */
function fitTable(table: HTMLTableElement): void {
  const box = table.parentElement;
  const heads = table.querySelectorAll<HTMLTableCellElement>('thead > tr:first-child > th');
  const cols = Array.from(table.querySelectorAll('col'));
  if (!box || heads.length < 2) return;
  const atEnd = box.scrollLeft >= box.scrollWidth - box.clientWidth - 1;
  table.removeAttribute('data-fit');
  box.removeAttribute('data-fitted');
  box.style.scrollPaddingLeft = '';
  table.style.tableLayout = '';
  cols.forEach((c) => (c.style.width = ''));
  table.style.width = 'max-content';
  const widths = Array.from(heads).map((th) => th.getBoundingClientRect().width);
  table.style.width = '';
  const fit = tableFit(box.clientWidth, widths[0]!, Math.max(...widths.slice(1)), widths.length - 1);
  if (fit) {
    table.setAttribute('data-fit', fit.wrap ? 'wrap' : 'fixed');
    box.setAttribute('data-fitted', '');
    table.style.tableLayout = 'fixed';
    table.style.width = `${fit.sticky + (widths.length - 1) * fit.col}px`;
    cols.forEach((c, i) => (c.style.width = `${i === 0 ? fit.sticky : fit.col}px`));
    // a scroll that comes to rest lines a period up with the pinned edge (index.css, touch screens)
    box.style.scrollPaddingLeft = `${fit.sticky}px`;
  }
  if (atEnd) box.scrollLeft = endScrollLeft(box.scrollWidth, box.clientWidth);
}

export function MetricTable({ metrics, pd, ticker, headCurrency, caption, corner }: {
  metrics: ShownMetric[];
  /** the columns and their headers: a company's processed facts, or the shared periods of Compare mode */
  pd: Pick<Processed, 'periodKeys' | 'getLabel'>;
  ticker: string;
  headCurrency: string | null;
  /** what a screen reader hears first: the section, the company and the unit */
  caption: string;
  /** the head of the names column: Metric, or Company in Compare mode */
  corner?: string;
}) {
  const pks = pd.periodKeys;
  // the first column printed on paper; the older ones carry data-print-old
  const from = printFrom(pks.length);
  const old = (j: number) => (j < from ? '' : undefined);
  const table = useRef<HTMLTableElement>(null);
  const refit = useCallback(() => {
    if (table.current) fitTable(table.current);
  }, []);
  // after every draw: the language, the mode or the company may have changed a width
  useLayoutEffect(refit);
  useEffect(() => {
    const box = table.current?.parentElement;
    let width = box?.clientWidth ?? 0;
    const seen = typeof ResizeObserver === 'undefined' || !box ? null : new ResizeObserver(() => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      refit();
    });
    if (box) seen?.observe(box);
    // the text size is a CSS variable: measured on the next frame, after the browser applied it
    const stop = textScale.subscribe(() => requestAnimationFrame(refit));
    void document.fonts?.ready.then(refit);
    return () => {
      seen?.disconnect();
      stop();
    };
  }, [refit]);
  return (
    <TableBox columns={`${ticker}|${pks.join(',')}`}>
      <table ref={table} className="w-full text-sm" style={{ fontSize: FS }}>
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          <col />
          {pks.map((pk, j) => <col key={pk} data-print-old={old(j)} />)}
        </colgroup>
        {/* sticky to the top of the box (accounts .pos-table thead), above the pinned names; every cell has its own
            background, so the rows scroll under it unseen */}
        <thead className="sticky top-0 z-20" data-sticky-head>
          <tr className="bg-slate-50 dark:bg-slate-800">
            <th
              scope="col"
              className={`text-left px-4 sticky left-0 z-10 bg-slate-50 dark:bg-slate-800 font-bold uppercase tracking-wide ${MUTED}`}
              style={{ fontSize: HEAD_FS, paddingTop: CELL_PY, paddingBottom: CELL_PY }}
            >
              {corner ?? t('Metric')}
            </th>
            {pks.map((pk, j) => (
              <th
                key={j}
                scope="col"
                className={`text-right ${cellX(j, pks.length)} uppercase tracking-wide whitespace-nowrap ${isTotal(pk) ? 'col-total font-extrabold' : `bg-slate-50 dark:bg-slate-800 font-bold ${MUTED}`} ${pk === TTM_KEY ? 'cursor-help' : ''}`}
                style={{ fontSize: HEAD_FS, paddingTop: CELL_PY, paddingBottom: CELL_PY }}
                title={pk === TTM_KEY ? t('Trailing twelve months: the sum of the last 4 quarters') : undefined}
                data-ttm={pk === TTM_KEY ? '' : undefined}
                data-total={isTotal(pk) ? '' : undefined}
                data-print-old={old(j)}
              >
                {pk === TTM_KEY ? t('TTM') : pd.getLabel(pk)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map((m) => (
            <tr key={m.key} data-metric={m.key} className="border-t border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-700/20">
              <th
                scope="row"
                className={`text-left px-4 font-medium ${INK} sticky left-0 z-10 bg-white dark:bg-slate-900 whitespace-nowrap`}
                style={{ paddingTop: CELL_PY, paddingBottom: CELL_PY }}
                data-tip={m.tip ? '' : undefined}
                data-pin
              >
                {/* the name and its unit explain themselves in a themed tooltip, and the ⓘ opens the Guide at the metric (ui/ColumnHelp.tsx);
                    a company's row in Compare mode has no tip, so no ⓘ */}
                <ColumnHelp hint={m.tip} ask={metricAsk(m.key, m.name ?? m.label)} name={m.label} overlay>
                  {(d) => (
                    <span aria-describedby={d}>
                      {/* a company of Compare mode: its colour, as on the chart */}
                      {m.color && <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: m.color }} />}
                      {m.label}
                      {rowUnit(m.unit, m.source?.currency, headCurrency) && (
                        <span className={`text-xs ${MUTED}`}> ({rowUnit(m.unit, m.source?.currency, headCurrency)})</span>
                      )}
                    </span>
                  )}
                </ColumnHelp>
                {/* the verdict's glyph after the name; the numbers stay uncoloured (red there would read as a minus) */}
                {m.verdict && m.verdict.verdict !== 'none' && <span className="ml-1.5"><VerdictMark result={m.verdict} unit={m.unit} rule={m.rule} /></span>}
              </th>
              {m.series.map((d, j) => (
                <td
                  key={j}
                  className={`${cellX(j, m.series.length)} text-right num whitespace-nowrap ${d.warn ? 'relative' : ''} ${isTotal(d.periodKey) ? 'col-total' : ''} ${
                    d.value != null && d.value < 0 ? 'text-red-600 dark:text-red-400' : INK
                  }`}
                  style={{ paddingTop: CELL_PY, paddingBottom: CELL_PY }}
                  // the provenance tooltip finds the cell by these (F16)
                  data-cell={d.value != null || d.nm ? m.key : undefined}
                  data-col={d.value != null || d.nm ? j : undefined}
                  data-print-old={old(j)}
                >
                  {d.nm ? (
                    <NotMeaningfulMark reason={d.nm} />
                  ) : d.derived && d.value != null ? (
                    <DerivedValue kind={d.derived}>{formatValue(d.value, m.unit)}</DerivedValue>
                  ) : (
                    formatValue(d.value, m.unit)
                  )}
                  {d.warn && <RevenueWarn warn={d.warn} unit={m.unit} source={m.source} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {from > 0 && (
        <p className="hidden pt-2 text-xs print:block" data-print-note>
          {t('Printed: the newest {n} of {total} periods; the CSV export has all of them', { n: pks.length - from, total: pks.length })}
        </p>
      )}
    </TableBox>
  );
}
