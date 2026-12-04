/// <reference lib="esnext" />
// The charts of a section in a grid: one, two, three or four columns by the window width, each drawn for the width of
// its column (ui/useGridColumn.ts, one width observer for the grid, UI review U35). Q mode draws the TTM line or the
// quarters (app/quarters.ts chartLine): the navbar's Quarters | TTM, or the chart's own choice made in its big view,
// marked on its tile until the navbar resets it (app/overrides.ts, ui/OwnChoiceMark.tsx)
import * as React from 'react';
import { effective, hasOverride } from '../app/overrides';
import type { Mode } from '../app/prefs';
import { qLines, setQLineOverride } from '../app/prefs';
import { chartLine } from '../app/quarters';
import type { ShownMetric } from './rows';
import { chartColor, MetricChart } from './MetricChart';
import { metricTitle } from './format';
import { OwnChoiceMark } from './OwnChoiceMark';
import { QLinePills, qLineWord } from './QLinePills';
import { CHART_GRID, useGridColumn } from './useGridColumn';
import { useStore } from './useStore';

export function ChartGrid({ metrics, mode, color }: { metrics: ShownMetric[]; mode: Mode; color: string }) {
  const { ref, chartWidth } = useGridColumn();
  const clr = chartColor(color);
  const { global, overrides } = useStore(qLines);
  return (
    <div ref={ref} className={CHART_GRID}>
      {metrics.map((m) => {
        const line = effective(global, overrides, m.key);
        const { points, ttm } = chartLine(m.series, m.ttm, mode, line);
        const q = mode === 'Q';
        return (
          <MetricChart
            key={m.key}
            data={points}
            ttm={ttm}
            zoomTools={q ? <QLinePills value={line} onChange={(v) => setQLineOverride(m.key, v)} data="chart" /> : undefined}
            mark={q && hasOverride(overrides, m.key) ? <OwnChoiceMark text={qLineWord(line)} /> : undefined}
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
