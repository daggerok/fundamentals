/// <reference lib="esnext" />
// The charts of a section in a grid: one, two, three or four columns by the window width, each drawn for the width of
// its column (ui/useGridColumn.ts, one width observer for the grid, UI review U35). Q mode draws the TTM line or the
// quarters, as Quarters | TTM says (app/quarters.ts chartLine)
import * as React from 'react';
import type { Mode } from '../app/prefs';
import { qLine } from '../app/prefs';
import { chartLine } from '../app/quarters';
import type { ShownMetric } from './rows';
import { chartColor, MetricChart } from './MetricChart';
import { metricTitle } from './format';
import { QLinePills } from './QLinePills';
import { CHART_GRID, useGridColumn } from './useGridColumn';
import { useStore } from './useStore';

export function ChartGrid({ metrics, mode, color }: { metrics: ShownMetric[]; mode: Mode; color: string }) {
  const { ref, chartWidth } = useGridColumn();
  const clr = chartColor(color);
  const line = useStore(qLine);
  return (
    <div ref={ref} className={CHART_GRID}>
      {metrics.map((m) => {
        const { points, ttm } = chartLine(m.series, m.ttm, mode, line);
        return (
          <MetricChart
            key={m.key}
            data={points}
            ttm={ttm}
            zoomTools={mode === 'Q' ? <QLinePills /> : undefined}
            color={clr}
            unit={m.unit}
            label={metricTitle(m.label, m.unit, m.source)}
            tip={m.tip}
            source={m.source}
            width={chartWidth}
          />
        );
      })}
    </div>
  );
}
