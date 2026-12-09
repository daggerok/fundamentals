/// <reference lib="esnext" />
// The charts of a section in a grid: one, two, three or four columns by the window width, each drawn for the width of
// its column (ui/useGridColumn.ts, one width observer for the grid, UI review U35). Each chart draws the navbar's period,
// or its own one chosen in its big view (the same Annual | Quarters | TTM | Interim switch, ui/PeriodPills.tsx), marked on
// its tile until the navbar resets it (app/overrides.ts, ui/OwnChoiceMark.tsx). A period of other data than the page's
// (Annual on a quarterly page) reads the company processed in that mode (`procIn`, App derives each mode once)
import * as React from 'react';
import { effective, hasOverride } from '../app/overrides';
import { hasOwnTtm, modeOf, periodOf, periodOff, shownPeriod, type Period, type PeriodScope } from '../app/period';
import type { Mode } from '../app/prefs';
import { chartColourBy, chartPeriods, setChartPeriod } from '../app/prefs';
import { hasValues, type Processed } from '../app/process';
import { chartLine } from '../app/quarters';
import { rowLabel, rowTip, type ShownMetric } from './rows';
import { lineColor } from '../app/verdict-look';
import { MetricChart } from './MetricChart';
import { metricTitle } from './format';
import { OwnChoiceMark } from './OwnChoiceMark';
import { PeriodPills, periodWord } from './PeriodPills';
import { CHART_GRID, useGridColumn } from './useGridColumn';
import { useStore } from './useStore';

/** the company in another mode than the page's, null while it has none */
export type ProcIn = (mode: Mode) => Processed | null;

/** one metric of `pd`: its line, the TTM line of Q mode and its source */
function metricIn(pd: Processed | null, key: string): Pick<ShownMetric, 'series' | 'ttm' | 'source'> {
  return { series: pd?.metricSeries[key] ?? pd?.computedSeries[key] ?? [], ttm: pd?.ttmSeries[key], source: pd?.metricSource[key] ?? pd?.computedSource[key] };
}

export function ChartGrid({ metrics, mode, color, avail, procIn, className = CHART_GRID, footer, anchors = true, after }: {
  metrics: ShownMetric[];
  /** the grid's own columns (the verdict panel has less room than a section card) */
  className?: string;
  /** a line under each chart (the verdict panel: the reason and Show on the page) */
  footer?: (m: ShownMetric) => React.ReactNode;
  /** marks each chart with its row's key for a jump from the verdict panel (ui/goToMetric.ts); off for the panel's own
   * copies, so a jump finds the chart of the page */
  anchors?: boolean;
  /** tiles after the charts in the same grid (the verdict panel: a lead row with no data) */
  after?: React.ReactNode;
  mode: Mode;
  color: string;
  /** what the company files (app/period.ts PeriodScope) */
  avail: { interim: boolean; quarterly: boolean };
  procIn: ProcIn;
}) {
  const { ref, chartWidth } = useGridColumn();
  const by = useStore(chartColourBy);
  const { line, overrides } = useStore(chartPeriods);
  const page = periodOf(mode, line);
  return (
    <div ref={ref} className={className}>
      {metrics.map((m) => {
        // the data of each period of this chart: the page's mode is on hand, the others are derived when asked
        const dataIn = (p: Period) => (modeOf(p, avail) === mode ? m : metricIn(procIn(modeOf(p, avail)), m.key));
        const scope: PeriodScope = {
          ...avail,
          chart: {
            ownTtm: () => { const q = dataIn('Q'); return hasOwnTtm(q.series, q.ttm); },
            has: (p) => hasValues(dataIn(p).series),
          },
        };
        // the page's period as this chart draws it (a balance under TTM draws its quarters), and the chart's own one when
        // it still applies (a choice made on another company may not)
        const pageHere = shownPeriod(page, scope);
        const own = effective(page, overrides, m.key);
        const p = hasOverride(overrides, m.key) && !periodOff(own, scope) ? shownPeriod(own, scope) : pageHere;
        const d = p === pageHere ? m : { ...m, ...dataIn(p) };
        const pm = modeOf(p, avail);
        const { points, ttm } = chartLine(d.series, d.ttm, pm, p === 'TTM' ? 'TTM' : 'Q');
        const label = pm === mode ? m.label : rowLabel(m.key, m.name ?? m.label, pm);
        const chart = (
          <MetricChart
            key={m.key}
            data={points}
            ttm={ttm}
            zoomTools={<PeriodPills value={p} onChange={(v) => setChartPeriod(m.key, v, pageHere)} offOf={(v) => periodOff(v, scope)} scope="chart" />}
            mark={p !== pageHere ? <OwnChoiceMark text={periodWord(p)} /> : undefined}
            color={lineColor(m.verdict?.verdict, by, m.section ?? color)}
            verdict={m.verdict}
            rule={m.rule}
            metricKey={anchors ? m.key : undefined}
            guideKey={m.key}
            unit={m.unit}
            label={metricTitle(label, m.unit, d.source)}
            tip={pm === mode ? m.tip : rowTip(m.key, pm)}
            source={d.source}
            width={chartWidth}
          />
        );
        return footer ? <div key={m.key} className="flex min-w-0 flex-col gap-1.5" data-area-chart={m.key}>{chart}{footer(m)}</div> : chart;
      })}
      {after}
    </div>
  );
}
