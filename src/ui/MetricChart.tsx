/// <reference lib="esnext" />
// One metric of a section drawn as a line (UI review U21 to U23), rebuilt on the accounts LineChart: drawn at the real
// width of its box (one width observer per grid, ui/ChartGrid.tsx), a crosshair and a tip with the period and the value
// under the pointer or a finger, `role="img"` with a name that says the periods and the latest value, and the latest
// value with its change against a year before in the head (app/chart-head.ts). fundamentals' own on top: the points
// sit by their period on a time axis, so missing years stay a gap (JPM share buybacks), the value axis runs from zero
// on 1, 2, 5 steps and a series that changes sign gets a zero line with the area filled toward it (app/chart-scale.ts)
// adapted from accounts src/viewer/ui/LineChart.tsx, pattern charts (no morph between periods; the axis and the period
// labels stay fundamentals' own, accounts labels the lowest, middle and highest values)
import * as React from 'react';
import { useState } from 'react';
import { latestChange } from '../app/chart-head';
import { chartScale, nearestIndex, periodPositions, xLabelIndexes } from '../app/chart-scale';
import { t } from '../app/i18n';
import type { MetricSource, Point } from '../app/process';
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

const BOX = 'bg-white/60 border-slate-200 dark:bg-slate-900/50 dark:border-slate-700/30';
const NAME = 'text-slate-600 dark:text-slate-400';
const MUTED = 'text-slate-500 dark:text-slate-400';
/** axis text: 11 px in the card's own colour at 0.6 opacity, like accounts (U23) */
const FS = 11;
const CHAR_W = FS * 0.62;
const signed = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });

type Valid = Point & { value: number };

export function MetricChart({ data, color, unit, label, tip, source, width }: {
  data: Point[];
  color: { line: string; fill: string };
  unit: string;
  label: string;
  /** the formula of the metric, the title of the chart's name */
  tip?: string;
  source?: MetricSource;
  /** the inner width of the chart's box: its column of the grid less its border and padding */
  width: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const valid = data.filter((d): d is Valid => typeof d.value === 'number');
  if (valid.length === 0) return null;
  if (valid.length === 1) {
    const point = valid[0]!;
    return (
      <div
        className={`rounded-lg p-4 border text-center ${BOX}`}
      >
        <div
          className={`font-medium ${NAME} ${tip ? 'cursor-help' : ''}`}
          style={{ fontSize: 'calc(12px * var(--scale, 1))' }}
          title={tip}
        >
          {label}
        </div>
        <div className="mt-3 num font-bold" style={{ color: color.line, fontSize: 'calc(20px * var(--scale, 1))' }}>
          {formatValue(point.value, unit)}
          <span className={`ml-1 text-xs font-normal text-slate-500`}>
            {rowUnit(unit, source?.currency, null)}
          </span>
        </div>
        <div className={`mt-1 text-xs text-slate-500`}>
          {point.label}
        </div>
      </div>
    );
  }
  const currency = source?.currency;
  const sc = chartScale(valid.map((d) => d.value));
  const top = Math.max(Math.abs(sc.min), Math.abs(sc.max));
  const yLabels = sc.ticks.map((v) => ({ v, text: compact(v, unit, currency, top) }));
  const labelW = Math.max(...valid.map((d) => String(d.label).length)) * CHAR_W;
  const W = Math.max(200, Math.floor(width));
  const PAD = { t: 10, r: Math.ceil(labelW / 2) + 2, b: 24, l: Math.ceil(Math.max(...yLabels.map((l) => l.text.length)) * CHAR_W) + 8 };
  const H = Math.round(Math.max(140, Math.min(200, W * 0.4)));
  const cw = W - PAD.l - PAD.r;
  const ch = H - PAD.t - PAD.b;
  // by period, not by index: a gap of years stays a gap
  const xs = periodPositions(valid.map((d) => d.periodKey)).map((u) => PAD.l + u * cw);
  const yp = (v: number) => PAD.t + ch - ((v - sc.min) / (sc.max - sc.min)) * ch;
  const pts = valid.map((d, i) => `${xs[i]},${yp(d.value)}`).join(' ');
  // the area is filled toward zero, so a loss lies under the zero line instead of looking like a smaller profit
  const y0 = yp(0);
  const area = `${xs[0]},${y0} ${pts} ${xs[xs.length - 1]},${y0}`;
  const xLabels = xLabelIndexes(xs, labelW);
  const last = valid[valid.length - 1]!;
  const latest = compact(last.value, unit, currency);
  const change = latestChange(valid, unit);
  const changeFrom = change ? valid.find((d) => d.periodKey === change.from)?.label : undefined;
  const name = t('{name}, {from} to {to}, latest {value}', { name: label, from: valid[0]!.label, to: last.label, value: latest });
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(nearestIndex(xs, e.clientX - r.left));
  };
  const hp = hover === null ? null : valid[hover] ?? null;
  return (
    <div className={`rounded-lg p-3 border ${BOX}`} data-chart={label}>
      {/* the name on the left, the latest value and its change against a year before on the right (U22) */}
      <div className="mb-1 flex items-baseline justify-between gap-2" style={{ fontSize: 'calc(12px * var(--scale, 1))' }}>
        <span className={`min-w-0 truncate font-medium ${NAME} ${tip ? 'cursor-help' : ''}`} title={tip}>{label}</span>
        <span className="flex flex-none items-baseline gap-1.5 whitespace-nowrap" title={t('Latest: {period}', { period: last.label })} data-chart-latest>
          <span className="num font-semibold" style={{ color: color.line }}>{latest}</span>
          {change && (
            <span className={`num ${MUTED}`} title={changeFrom ? t('Against {period}', { period: changeFrom }) : undefined} data-chart-change>
              {change.kind === 'pp' ? t('{n} pp', { n: signed.format(change.value) }) : `${signed.format(change.value)}%`}
            </span>
          )}
        </span>
      </div>
      <div className="relative">
        {/* a vertical swipe over the chart scrolls the page on a phone (touch-pan-y, accounts); a sideways finger moves
            the crosshair, and when the browser takes the swipe for the page it cancels the pointer */}
        <svg width={W} height={H} role="img" aria-label={name} className="block max-w-full touch-pan-y select-none"
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} onPointerCancel={() => setHover(null)}>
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
          {/* a derived point (Q4 as the year minus nine months) is hollow; the tip says how it was derived */}
          {valid.map((d, i) =>
            d.derived ? (
              <circle key={d.periodKey} cx={xs[i]} cy={yp(d.value)} r="3" fill="none" stroke={color.line} strokeWidth="1.5" data-derived={d.derived} />
            ) : (
              <circle key={d.periodKey} cx={xs[i]} cy={yp(d.value)} r="3" fill={color.line} />
            ),
          )}
          {xLabels.map((i) => (
            <text key={`x-${i}`} x={xs[i]} y={H - 6} textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-period>
              {valid[i]!.label}
            </text>
          ))}
          {hp && (
            <g data-crosshair>
              <line x1={xs[hover!]} x2={xs[hover!]} y1={PAD.t} y2={PAD.t + ch} stroke="currentColor" strokeOpacity="0.35" />
              <circle cx={xs[hover!]} cy={yp(hp.value)} r="4.5" fill={color.line} />
            </g>
          )}
        </svg>
        {hp && (
          // one line over the head of the chart, so the line under the pointer stays in sight (accounts)
          <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-xs shadow dark:border-slate-700 dark:bg-slate-800"
            style={{ left: Math.max(0, Math.min(xs[hover!]! - 70, W - 160)) }} data-chart-tip>
            <span className="num font-semibold">{compact(hp.value, unit, currency)}</span>{' '}
            <span className={MUTED}>{hp.label}</span>
            {hp.derived && <span className={`block ${MUTED}`}>{derivedText(hp.derived)}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
