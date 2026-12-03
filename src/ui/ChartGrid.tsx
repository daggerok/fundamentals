/// <reference lib="esnext" />
// The charts of a section in a grid: one, two, three or four columns by the window width. One width observer for the
// grid instead of one per chart (UI review U35); the column width is read from the grid's own layout, so each chart is
// drawn for the room it has, in the card and in its big view alike
import * as React from 'react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Mode } from '../app/prefs';
import { chartPoints } from '../app/quarters';
import type { ShownMetric } from './rows';
import { chartColor, MetricChart } from './MetricChart';
import { metricTitle } from './format';
import { useWidth } from './useWidth';

/** border and padding of a chart's box (1 px and p-3 on each side) */
const CHART_INSET = 26;
/** the drawing width before the grid was measured */
const UNMEASURED = 400;

export function ChartGrid({ metrics, mode, color, dark }: { metrics: ShownMetric[]; mode: Mode; color: string; dark: boolean }) {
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
  const clr = chartColor(color, dark);
  return (
    <div ref={ref} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {metrics.map((m) => (
        <MetricChart
          key={m.key}
          data={chartPoints(m.series, mode)}
          color={clr}
          unit={m.unit}
          label={metricTitle(m.label, m.unit, m.source)}
          tip={m.tip}
          source={m.source}
          dark={dark}
          width={column ? column - CHART_INSET : UNMEASURED}
        />
      ))}
    </div>
  );
}
