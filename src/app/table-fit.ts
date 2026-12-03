/// <reference lib="esnext" />
// How wide the pinned metric column of a statement table is, so the columns right of it show whole (a phone at 390 px
// showed "…,345" of a column half under the pinned names). Every period column gets the width of the widest one; the
// pinned column takes what is left after k whole columns, so at the right end, where a table opens (ui/TableBox.tsx),
// the first visible period starts exactly at the pinned column's edge. Used by ui/MetricTable.tsx; fundamentals' own

/** the narrowest pinned column worth wrapping the metric names into, before a table shows only one period */
export const MIN_STICKY = 112;
/** below this the pinned column is no column: the table keeps its natural layout */
const FLOOR = 64;

export type TableFit = {
  /** width of the pinned metric column */
  sticky: number;
  /** width of every period column */
  col: number;
  /** how many whole period columns are in view next to the pinned one */
  shown: number;
  /** the pinned column is narrower than its longest name: the names wrap */
  wrap: boolean;
};

/**
 * `box` is the width of the scrolling box, `sticky` the natural width of the metric column, `col` the natural width of
 * the widest period column, `n` the number of periods. Null when the whole table fits (nothing scrolls sideways) or
 * nothing was measured (a hidden box)
 */
export function tableFit(box: number, sticky: number, col: number, n: number, minSticky = MIN_STICKY): TableFit | null {
  if (!(box > 0) || !(col > 0) || !(n > 0) || !(sticky > 0)) return null;
  const width = Math.ceil(col);
  if (sticky + n * width <= box) return null;
  // the names keep their width while two periods or more fit beside them; else they wrap into what one period leaves
  let shown = Math.floor((box - sticky) / width);
  if (shown < 2) shown = Math.max(1, Math.floor((box - minSticky) / width));
  shown = Math.min(shown, n);
  const pinned = box - shown * width;
  if (pinned < FLOOR) return null;
  return { sticky: pinned, col: width, shown, wrap: pinned < sticky };
}
