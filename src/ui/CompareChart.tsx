/// <reference lib="esnext" />
// One metric of Compare mode (UI review U24): one line per company on one value axis, in the company's colour
// (app/compare.ts compareColor), over the periods all of them have. The head names the metric and, as the legend, each
// company with its latest value; a crosshair under the pointer or a finger shows the period and every company's value.
// The axis, the period labels and the hover rules are the section charts' own (app/chart-scale.ts, ui/MetricChart.tsx):
// zero always on the axis on 1, 2, 5 steps, labels counted back from the newest. The points sit evenly by period (the
// companies' fiscal calendars differ, the label is what they share). A missing value breaks the line
import * as React from 'react';
import { useState } from 'react';
import { chartScale, nearestIndex, xLabelIndexes } from '../app/chart-scale';
import { t } from '../app/i18n';
import { compact, DASH, indexed } from './format';
import { BOX, CHAR_W, FS, NAME } from './MetricChart';

export type CompareLine = { sym: string; color: string; values: ReadonlyArray<number | null>; currency?: string | null };

const MUTED = 'text-slate-500 dark:text-slate-400';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** the runs of a line without gaps, as point lists of an SVG polyline */
function segments(values: ReadonlyArray<number | null>, x: (i: number) => number, y: (v: number) => number): string[] {
  const out: string[] = [];
  let run: string[] = [];
  values.forEach((v, i) => {
    if (isNum(v)) run.push(`${x(i)},${y(v)}`);
    else if (run.length) { out.push(run.join(' ')); run = []; }
  });
  if (run.length) out.push(run.join(' '));
  return out;
}

export function CompareChart({ name, unit, labels, lines, width, tip }: {
  name: string;
  unit: string;
  labels: readonly string[];
  lines: readonly CompareLine[];
  /** the inner width of the chart's box */
  width: number;
  tip?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const all = lines.flatMap((l) => l.values.filter(isNum));
  const currency = lines.find((l) => l.currency)?.currency ?? null;
  // a value of a line: short money and counts, the index with its one decimal (the table's cell)
  const valueText = (v: number | null | undefined, l: CompareLine): string =>
    !isNum(v) ? DASH : unit === 'idx' ? indexed(v) : compact(v as number, unit, l.currency ?? currency);
  const latestOf = (l: CompareLine) => {
    for (let i = l.values.length - 1; i >= 0; i--) if (isNum(l.values[i])) return { i, v: l.values[i] as number };
    return null;
  };
  // the legend: each company, its colour and its latest value
  const legend = (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5" data-compare-legend>
      {lines.map((l) => {
        const last = latestOf(l);
        return (
          <span key={l.sym} className="inline-flex items-baseline gap-1 whitespace-nowrap" title={last ? labels[last.i] : undefined} data-legend={l.sym}>
            <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: l.color }} />
            <span className="font-semibold">{l.sym}</span>
            <span className="num text-slate-700 dark:text-slate-200">{valueText(last?.v, l)}</span>
          </span>
        );
      })}
    </div>
  );
  const head = (
    <div className="mb-1 flex flex-col gap-0.5" style={{ fontSize: 'calc(12px * var(--scale, 1))' }}>
      <span className={`min-w-0 truncate font-medium ${NAME} ${tip ? 'cursor-help' : ''}`} title={tip}>{name}</span>
      {legend}
    </div>
  );
  if (!all.length || labels.length < 1) {
    return (
      <div className={`rounded-lg p-3 border ${BOX}`} data-compare-chart={name}>
        {head}
        <p className={`text-xs ${MUTED}`}>{t('No data')}</p>
      </div>
    );
  }
  const sc = chartScale(all);
  const top = Math.max(Math.abs(sc.min), Math.abs(sc.max));
  const yLabels = sc.ticks.map((v) => ({ v, text: compact(v, unit, currency, top) }));
  const labelW = Math.max(...labels.map((l) => l.length)) * CHAR_W;
  const W = Math.max(200, Math.floor(width));
  const PAD = { t: 10, r: Math.ceil(labelW / 2) + 2, b: 24, l: Math.ceil(Math.max(...yLabels.map((l) => l.text.length)) * CHAR_W) + 8 };
  const H = Math.round(Math.max(140, Math.min(200, W * 0.4)));
  const cw = W - PAD.l - PAD.r;
  const ch = H - PAD.t - PAD.b;
  const xs = labels.map((_, i) => PAD.l + (labels.length > 1 ? (i / (labels.length - 1)) * cw : cw / 2));
  const yp = (v: number) => PAD.t + ch - ((v - sc.min) / (sc.max - sc.min)) * ch;
  const y0 = yp(0);
  const xLabels = xLabelIndexes(xs, labelW);
  const aria = t('{name}, {from} to {to}: {companies}', {
    name,
    from: labels[0]!,
    to: labels[labels.length - 1]!,
    companies: lines.map((l) => { const last = latestOf(l); return `${l.sym} ${valueText(last?.v, l)}`; }).join(', '),
  });
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    // the drawing may be scaled down (print, a narrow box): back to the drawing's own x
    setHover(nearestIndex(xs, ((e.clientX - r.left) * W) / (r.width || W)));
  };
  return (
    <div className={`rounded-lg p-3 border ${BOX}`} data-compare-chart={name}>
      {head}
      <div className="relative">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} className="block max-w-full touch-pan-y select-none"
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} onPointerCancel={() => setHover(null)}>
          {yLabels.map((tick) => (
            <g key={tick.v}>
              {tick.v !== 0 && <line x1={PAD.l} y1={yp(tick.v)} x2={W - PAD.r} y2={yp(tick.v)} stroke="currentColor" strokeOpacity="0.15" strokeDasharray="4 4" />}
              <text x={PAD.l - 6} y={yp(tick.v) + 4} textAnchor="end" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-tick>{tick.text}</text>
            </g>
          ))}
          <line x1={PAD.l} y1={y0} x2={W - PAD.r} y2={y0} stroke="currentColor" strokeOpacity={sc.zero ? 0.6 : 0.3} />
          {lines.map((l) => (
            <g key={l.sym} data-compare-line={l.sym}>
              {segments(l.values, (i) => xs[i]!, yp).map((pts, k) => (
                <polyline key={k} points={pts} fill="none" style={{ stroke: l.color }} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              ))}
              {l.values.map((v, i) => (isNum(v) ? <circle key={i} cx={xs[i]} cy={yp(v)} r="2.5" style={{ fill: l.color }} /> : null))}
            </g>
          ))}
          {xLabels.map((i) => (
            <text key={`x-${i}`} x={xs[i]} y={H - 6} textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-period>{labels[i]}</text>
          ))}
          {hover !== null && (
            <g data-crosshair>
              <line x1={xs[hover]} x2={xs[hover]} y1={PAD.t} y2={PAD.t + ch} stroke="currentColor" strokeOpacity="0.35" />
              {lines.map((l) => (isNum(l.values[hover]) ? <circle key={l.sym} cx={xs[hover]} cy={yp(l.values[hover] as number)} r="4.5" style={{ fill: l.color }} /> : null))}
            </g>
          )}
        </svg>
        {hover !== null && (
          // the period and every company's value, over the head, so the lines under the pointer stay in sight
          <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-xs shadow dark:border-slate-700 dark:bg-slate-800"
            style={{ left: Math.max(0, Math.min(xs[hover]! - 70, W - 170)) }} data-chart-tip>
            <span className={`block ${MUTED}`}>{labels[hover]}</span>
            {lines.map((l) => (
              <span key={l.sym} className="flex items-baseline gap-1.5">
                <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: l.color }} />
                <span className="font-semibold">{l.sym}</span>
                <span className="num ml-auto pl-2">{valueText(l.values[hover], l)}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
