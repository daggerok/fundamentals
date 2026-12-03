/// <reference lib="esnext" />
// One metric of a section drawn as a line (moved out of main.tsx, UI review U34; still the old drawing, the hover values
// come with the accounts LineChart): the value axis on 1, 2, 5 steps from zero, the unit in every label, the period labels
// counted back from the newest. The width comes from the grid (ui/ChartGrid.tsx, one ResizeObserver per grid, U35)
import * as React from 'react';
import { chartScale, xLabelIndexes } from '../app/chart-scale';
import type { MetricSource } from '../app/process';
import { compact, formatValue, rowUnit } from './format';
import { derivedText } from './words';

/** the line and fill of a section colour (app/statements.ts `color`) in each theme */
const COLORS: Record<string, { dark: { line: string; fill: string }; light: { line: string; fill: string } }> = {
  emerald: { dark: { line: '#34d399', fill: 'rgba(52,211,153,0.15)' }, light: { line: '#059669', fill: 'rgba(5,150,105,0.12)' } },
  blue: { dark: { line: '#60a5fa', fill: 'rgba(96,165,250,0.15)' }, light: { line: '#2563eb', fill: 'rgba(37,99,235,0.12)' } },
  purple: { dark: { line: '#c084fc', fill: 'rgba(192,132,252,0.15)' }, light: { line: '#7c3aed', fill: 'rgba(124,58,237,0.12)' } },
  amber: { dark: { line: '#fbbf24', fill: 'rgba(251,191,36,0.15)' }, light: { line: '#d97706', fill: 'rgba(217,119,6,0.12)' } },
};
export const chartColor = (color: string, dark: boolean) => (COLORS[color] ?? COLORS.emerald!)[dark ? 'dark' : 'light'];

export const MetricChart = ({
  data,
  color,
  unit,
  label,
  tip,
  source,
  dark,
  width,
}: {
  data: any[];
  color: { line: string; fill: string };
  unit: string;
  label: string;
  /** the formula of the metric, the title of the chart's name */
  tip?: string;
  source?: MetricSource;
  dark: boolean;
  /** the inner width of the chart's box: its column of the grid less its border and padding */
  width: number;
}) => {
  const valid = data.filter((d) => d.value != null);
  if (valid.length === 0) return null;
  if (valid.length === 1) {
    const point = valid[0];
    return (
      <div
        className={`rounded-lg p-4 border text-center ${dark ? 'bg-slate-900/50 border-slate-700/30' : 'bg-white/60 border-slate-200'}`}
      >
        <div
          className={`font-medium ${dark ? 'text-slate-400' : 'text-slate-600'} ${tip ? 'cursor-help' : ''}`}
          style={{ fontSize: 'calc(12px * var(--scale, 1))' }}
          title={tip}
        >
          {label}
        </div>
        <div className="mt-3 num font-bold" style={{ color: color.line, fontSize: 'calc(20px * var(--scale, 1))' }}>
          {formatValue(point.value, unit)}
          <span className={`ml-1 text-xs font-normal ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
            {rowUnit(unit, source?.currency, null)}
          </span>
        </div>
        <div className={`mt-1 text-xs ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
          {point.label}
        </div>
      </div>
    );
  }
  // the value axis and the period labels (app/chart-scale.ts, ui/format.ts compact): ticks on 1, 2, 5 steps from zero,
  // the unit in every label ($400B, 12.5%, 1.8x), 11 px text in the card's own colour at 0.6 opacity like accounts
  // LineChart, horizontal period labels counted back from the newest (U21, U23)
  const FS = 11;
  const charW = FS * 0.62;
  const sc = chartScale(valid.map((d) => d.value));
  const top = Math.max(Math.abs(sc.min), Math.abs(sc.max));
  const yLabels = sc.ticks.map((v) => ({ v, text: compact(v, unit, source?.currency, top) }));
  const labelW = Math.max(...valid.map((d) => String(d.label).length)) * charW;
  const W = Math.max(280, width - 24);
  const PAD = {
    t: 10,
    r: Math.ceil(labelW / 2) + 2,
    b: 24,
    l: Math.ceil(Math.max(...yLabels.map((l) => l.text.length)) * charW) + 8,
  };
  const H = Math.max(140, Math.min(200, W * 0.4));
  const cw = W - PAD.l - PAD.r,
    ch = H - PAD.t - PAD.b;
  const xp = (i: number) => PAD.l + (i / (valid.length - 1)) * cw;
  const yp = (v: number) => PAD.t + ch - ((v - sc.min) / (sc.max - sc.min)) * ch;
  const pts = valid.map((d, i) => `${xp(i)},${yp(d.value)}`).join(' ');
  // the area is filled toward zero, so a loss lies under the zero line instead of looking like a smaller profit
  const y0 = yp(0);
  const area = `${xp(0)},${y0} ${pts} ${xp(valid.length - 1)},${y0}`;
  const xLabels = xLabelIndexes(valid.length, cw, labelW);
  return (
    <div
      className={`rounded-lg p-3 border ${dark ? 'bg-slate-900/50 border-slate-700/30' : 'bg-white/60 border-slate-200'}`}
      data-chart={label}
    >
      <div
        className={`mb-1 font-medium text-center ${dark ? 'text-slate-400' : 'text-slate-600'} ${tip ? 'cursor-help' : ''}`}
        style={{ fontSize: 'calc(12px * var(--scale, 1))' }}
        title={tip}
      >
        {label}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {yLabels.map((tick) => (
          <g key={tick.v}>
            {tick.v !== 0 && (
              <line x1={PAD.l} y1={yp(tick.v)} x2={W - PAD.r} y2={yp(tick.v)} stroke="currentColor" strokeOpacity="0.15" strokeDasharray="4 4" />
            )}
            <text x={PAD.l - 6} y={yp(tick.v) + 4} textAnchor="end" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-tick>
              {tick.text}
            </text>
          </g>
        ))}
        <polygon points={area} fill={color.fill} />
        {/* zero: the floor of an all-positive chart, a line across the middle when the values change sign */}
        <line x1={PAD.l} y1={y0} x2={W - PAD.r} y2={y0} stroke="currentColor" strokeOpacity={sc.zero ? 0.6 : 0.3} data-zero={sc.zero ? 'inside' : 'floor'} />
        <polyline points={pts} fill="none" stroke={color.line} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {/* a derived point (Q4 as the year minus nine months) is hollow and says so on hover */}
        {valid.map((d, i) =>
          d.derived ? (
            <circle key={i} cx={xp(i)} cy={yp(d.value)} r="3" fill="none" pointerEvents="all" stroke={color.line} strokeWidth="1.5" data-derived={d.derived}>
              <title>{`${d.label}: ${derivedText(d.derived)}`}</title>
            </circle>
          ) : (
            <circle key={i} cx={xp(i)} cy={yp(d.value)} r="3" fill={color.line} />
          ),
        )}
        {xLabels.map((i) => (
          <text key={`x-${i}`} x={xp(i)} y={H - 6} textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-period>
            {valid[i].label}
          </text>
        ))}
      </svg>
    </div>
  );
};
