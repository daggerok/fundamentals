/// <reference lib="esnext" />
// The width of one column of a chart grid (ui/ChartGrid.tsx, ui/CompareView.tsx): one width observer for the grid
// instead of one per chart (UI review U35); the column width is read from the grid's own layout, so each chart is drawn
// for the room it has, in the card and in its big view alike. Moved out of ui/ChartGrid.tsx for the Compare charts
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useWidth } from './useWidth';

/** border and padding of a chart's box (1 px and p-3 on each side) */
export const CHART_INSET = 26;
/** the drawing width before the grid was measured */
export const UNMEASURED = 400;

/** a ref for the grid and the drawing width of a chart in one of its columns */
export function useGridColumn(): { ref: (el: HTMLDivElement | null) => void; chartWidth: number } {
  const grid = useRef<HTMLDivElement | null>(null);
  const [setBox, width] = useWidth<HTMLDivElement>();
  const ref = useCallback((el: HTMLDivElement | null) => {
    grid.current = el;
    setBox(el);
  }, [setBox]);
  const [column, setColumn] = useState(0);
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el || !width) return;
    // "300px 300px 300px": the first track is the width of every column
    const first = parseFloat(getComputedStyle(el).gridTemplateColumns);
    setColumn(Number.isFinite(first) && first > 0 ? first : width);
  }, [width]);
  return { ref, chartWidth: column ? column - CHART_INSET : UNMEASURED };
}

/** the grid of charts: one, two, three or four columns by the window width */
export const CHART_GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4';
