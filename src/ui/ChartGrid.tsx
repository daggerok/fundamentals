/// <reference lib="esnext" />
// The charts of a section in a grid: one, two, three or four columns by the window width, each drawn for the width of
// its column (ui/useGridColumn.ts, one width observer for the grid, UI review U35)
import * as React from 'react';
import type { Mode } from '../app/prefs';
import { chartPoints } from '../app/quarters';
import type { ShownMetric } from './rows';
import { chartColor, MetricChart } from './MetricChart';
import { metricTitle } from './format';
import { CHART_GRID, useGridColumn } from './useGridColumn';

export function ChartGrid({ metrics, mode, color }: { metrics: ShownMetric[]; mode: Mode; color: string }) {
  const { ref, chartWidth } = useGridColumn();
  const clr = chartColor(color);
  return (
    <div ref={ref} className={CHART_GRID}>
      {metrics.map((m) => (
        <MetricChart
          key={m.key}
          data={chartPoints(m.series, mode)}
          color={clr}
          unit={m.unit}
          label={metricTitle(m.label, m.unit, m.source)}
          tip={m.tip}
          source={m.source}
          width={chartWidth}
        />
      ))}
    </div>
  );
}
