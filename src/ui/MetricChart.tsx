/// <reference lib="esnext" />
// One metric of a section drawn as a line (UI review U21 to U23), rebuilt on the accounts LineChart: drawn at the real
// width of its box (one width observer per grid, ui/ChartGrid.tsx), a crosshair and a tip with the period and the value
// under the pointer or a finger, `role="img"` with a name that says the periods and the latest value, and the latest
// value with its change against a year before in the head (app/chart-head.ts). Level lines mark the newest, lowest and
// highest values, each said exactly on the value axis (ui/ValueMarks.tsx). fundamentals' own on top: the points
// sit by their period on a time axis, so missing years stay a gap (JPM share buybacks), the value axis runs from zero
// on 1, 2, 5 steps and a series that changes sign gets a zero line with the area filled toward it (app/chart-scale.ts)
// adapted from accounts src/viewer/ui/LineChart.tsx, pattern charts (no morph between periods; the axis and the period
// labels stay fundamentals' own, accounts labels the lowest, middle and highest values). The viewBox lets a printed page
// narrower than the screen scale the drawing down instead of cutting it (index.css print view)
// ⤢ at the far right of the head opens this one chart big in a window over the page (ui/Zoom.tsx, owner 2026-12-03:
// "we must have it for each individual chart but not for the card"): its name as the title, the latest value and its
// change next to ✕, the same line with its own crosshair and tip, taking all the height of the full screen window (ui/BigRoom.tsx, app/chart-size.ts).
// A metric with one value is a number, not a line, and has no ⤢. The TTM line of a Q mode chart (`ttm`, owner
// 2026-12-03: "we have this jumpings I dont like") is drawn smooth (app/chart-scale.ts smoothPath) with a dot only at its
// newest point, its tip and name say TTM; Quarters | TTM sits in its big view (`zoomTools`) and sets this chart's own line,
// which its tile then marks next to the latest value (`mark`, ui/OwnChoiceMark.tsx) until the navbar resets it.
// The colour comes from its verdict or its section (app/verdict-look.ts); the verdict's glyph sits before the latest
// value, with its word in the big view, and its reason ends the accessible name (ui/VerdictMark.tsx, owner 2026-12-04)
import * as React from 'react';
import { useRef, useState } from 'react';
import { latestChange } from '../app/chart-head';
import { chartScale, lineRuns, nearestIndex, periodPositions, smoothPath, xLabelIndexes } from '../app/chart-scale';
import { tileHeight } from '../app/chart-size';
import { t } from '../app/i18n';
import type { MetricSource, Point } from '../app/process';
import type { VerdictResult } from '../app/verdict';
import type { Rule } from '../app/verdict-rules';
import type { LineColor } from '../app/verdict-look';
import { valueMarks } from '../app/value-marks';
import { BigRoom } from './BigRoom';
import { ColumnHelp, metricAsk } from './ColumnHelp';
import { compact, formatValue, rowUnit } from './format';
import { placeMarks, ValueMarkLabels, ValueMarkLines } from './ValueMarks';
import { VerdictMark } from './VerdictMark';
import { basisNote } from './verdict-explain';
import { verdictReason, verdictWord } from './verdict-words';
import { derivedText } from './words';
import { Zoom } from './Zoom';
import { ZoomButton } from './ZoomButton';

/** the box, the name colour and the axis text of a chart, shared with the Compare charts (ui/CompareChart.tsx) */
export const BOX = 'bg-white/60 border-slate-200 dark:bg-slate-900/50 dark:border-slate-700/30';
export const NAME = 'text-slate-600 dark:text-slate-400';
const MUTED = 'text-slate-500 dark:text-slate-400';
/** axis text: 11 px in the card's own colour at 0.6 opacity, like accounts (U23) */
export const FS = 11;
export const CHAR_W = FS * 0.62;
const signed = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });

type Valid = Point & { value: number };
type Color = LineColor;
/** what the head, the drawing and the big view share: the points with a value, their unit, currency and colour */
type Line = { valid: Valid[]; unit: string; currency: string | null | undefined; color: Color; label: string; ttm: boolean; verdict?: VerdictResult };

export function MetricChart({ data, color, unit, label, tip, source, width, ttm = false, zoomTools, mark, verdict, metricKey, guideKey, rule }: {
  data: Point[];
  /** the points are the TTM line of Q mode: a smooth line, TTM in its tip */
  ttm?: boolean;
  /** what the big view shows next to the latest value (Quarters | TTM in Q mode) */
  zoomTools?: React.ReactNode;
  /** a chart's own choice (ui/OwnChoiceMark.tsx), drawn before the latest value in the tile's head */
  mark?: React.ReactNode;
  /** the verdict of the metric (app/verdict.ts): its glyph in the head, its word in the big view */
  verdict?: VerdictResult;
  /** the rule that judged it, for the thresholds in the mark's tooltip */
  rule?: Rule;
  /** the row's key, for a jump from the Overview (ui/goToMetric.ts) */
  metricKey?: string;
  /** the row's key for the ⓘ of the name that jumps into the Guide (ui/ColumnHelp.tsx); without it the name has no ⓘ */
  guideKey?: string;
  color: Color;
  unit: string;
  label: string;
  /** the formula of the metric, the title of the chart's name */
  tip?: string;
  source?: MetricSource;
  /** the inner width of the chart's box: its column of the grid less its border and padding */
  width: number;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const valid = data.filter((d): d is Valid => typeof d.value === 'number');
  if (valid.length === 0) return null;
  if (valid.length === 1) {
    const point = valid[0]!;
    return (
      <div
        className={`rounded-lg p-4 border text-center ${BOX}`}
      >
        <div className={`font-medium ${NAME}`} style={{ fontSize: 'calc(12px * var(--scale, 1))' }}>
          {guideKey ? <ColumnHelp hint={tip} ask={metricAsk(guideKey, label)} name={label}>{(d) => <span aria-describedby={d}>{label}</span>}</ColumnHelp> : label}
        </div>
        <div className="mt-3 num font-bold" style={{ color: color.ink, fontSize: 'calc(20px * var(--scale, 1))' }}>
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
  // the verdict judges the newest data: said next to the glyph when this chart draws another period
  const note = verdict ? basisNote(verdict, { ttm, last: valid[valid.length - 1]!.label }) : '';
  const line: Line = { valid, unit, currency: source?.currency, color, label, ttm, verdict };
  const W = Math.max(200, Math.floor(width));
  return (
    <div ref={box} className={`rounded-lg p-3 border ${BOX}`} data-chart={label} data-metric={metricKey}>
      {/* the name on the left, the latest value and its change against a year before on the right (U22), ⤢ at the far
          right of the title's line; when the name and the value do not fit on one line the value goes below it */}
      <div className="mb-1 flex items-start gap-2" style={{ fontSize: 'calc(12px * var(--scale, 1))' }}>
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
          {guideKey
            ? <ColumnHelp hint={tip} ask={metricAsk(guideKey, label)} name={label} className="min-w-0 max-w-full">{(d) => <span className={`min-w-0 truncate font-medium ${NAME}`} aria-describedby={d}>{label}</span>}</ColumnHelp>
            : <span className={`min-w-0 max-w-full truncate font-medium ${NAME}`}>{label}</span>}
          <span className="ml-auto flex flex-none items-baseline gap-1.5">{mark}<VerdictMark result={verdict} unit={unit} rule={rule} note={note} /><Latest line={line} /></span>
        </div>
        <ZoomButton label={t('Open {name} big', { name: label })} title={t('Open big')} onClick={() => setOpen(true)} data-chart-expand />
      </div>
      <Plot line={line} width={W} height={tileHeight(W)} />
      <Zoom open={open} title={label} origin={box} onClose={() => setOpen(false)}
        tools={<>{zoomTools}<VerdictMark result={verdict} unit={unit} rule={rule} word note={note} /><Latest line={line} style={{ fontSize: 'calc(14px * var(--scale, 1))' }} /></>}>
        <BigRoom>{(w, h) => <Plot line={line} width={w} height={h} />}</BigRoom>
      </Zoom>
    </div>
  );
}

/** the latest value of a line and its change against a year before: `$416.16B +6.4%` */
function Latest({ line, className = '', style }: { line: Line; className?: string; style?: React.CSSProperties }) {
  const { valid, unit, currency, color } = line;
  const last = valid[valid.length - 1]!;
  const change = latestChange(valid, unit);
  const changeFrom = change ? valid.find((d) => d.periodKey === change.from)?.label : undefined;
  return (
    <span className={`flex flex-none items-baseline gap-1.5 whitespace-nowrap ${className}`} style={style} title={t('Latest: {period}', { period: last.label })} data-chart-latest>
      <span className="num font-semibold" style={{ color: color.ink }}>{compact(last.value, unit, currency)}</span>
      {change && (
        <span className={`num ${MUTED}`} title={changeFrom ? t('Against {period}', { period: changeFrom }) : undefined} data-chart-change>
          {change.kind === 'pp' ? t('{n} pp', { n: signed.format(change.value) }) : `${signed.format(change.value)}%`}
        </span>
      )}
    </span>
  );
}

/** the drawing of a line: axes, area, points, period labels, the crosshair and the tip under the pointer */
function Plot({ line, width: W, height: H }: { line: Line; width: number; height: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const { valid, unit, currency, color, label, ttm, verdict } = line;
  const basis = ttm ? t('TTM') : '';
  const sc = chartScale(valid.map((d) => d.value));
  const top = Math.max(Math.abs(sc.min), Math.abs(sc.max));
  const yLabels = sc.ticks.map((v) => ({ v, text: compact(v, unit, currency, top) }));
  const labelW = Math.max(...valid.map((d) => String(d.label).length)) * CHAR_W;
  const marks = valueMarks([valid.map((d) => d.value)], (v) => compact(v, unit, currency));
  const PAD = { t: 10, r: Math.ceil(labelW / 2) + 2, b: 24, l: Math.ceil(Math.max(...yLabels.map((l) => l.text.length), ...marks.map((k) => k.text.length)) * CHAR_W) + 8 };
  const cw = W - PAD.l - PAD.r;
  const ch = H - PAD.t - PAD.b;
  // by period, not by index: a gap of years stays a gap
  const xs = periodPositions(valid.map((d) => d.periodKey)).map((u) => PAD.l + u * cw);
  const yp = (v: number) => PAD.t + ch - ((v - sc.min) / (sc.max - sc.min)) * ch;
  const ys = valid.map((d) => yp(d.value));
  // the area is filled toward zero, so a loss lies under the zero line instead of looking like a smaller profit
  const y0 = yp(0);
  const { placed, covers } = placeMarks(marks, yp, PAD.t, PAD.t + ch);
  // a break where the company did not report a period: one line and one area per run, a lone point is only its dot
  const runs = lineRuns(valid.map((d) => d.periodKey)).map(([from, to]) => {
    const px = xs.slice(from, to + 1);
    const py = ys.slice(from, to + 1);
    const pts = px.map((x, i) => `${x},${py[i]}`).join(' ');
    const curve = ttm ? smoothPath(px, py) : '';
    return {
      from, to, pts,
      area: `${px[0]},${y0} ${pts} ${px[px.length - 1]},${y0}`,
      curve,
      curveArea: `${curve} L${px[px.length - 1]},${y0} L${px[0]},${y0} Z`,
    };
  });
  const joined = runs.filter((r) => r.to > r.from);
  const xLabels = xLabelIndexes(xs, labelW);
  const last = valid[valid.length - 1]!;
  const said = verdict && verdict.verdict !== 'none' ? t(', verdict: {word}, {reason}', { word: verdictWord(verdict.verdict).toLowerCase(), reason: verdictReason(verdict, unit) }) : '';
  const name = t('{name}, {from} to {to}, latest {value}', { name: basis ? `${label}, ${basis}` : label, from: valid[0]!.label, to: last.label, value: compact(last.value, unit, currency) }) + said;
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(nearestIndex(xs, e.clientX - r.left));
  };
  const hp = hover === null ? null : valid[hover] ?? null;
  return (
    <div className="relative">
      {/* a vertical swipe over the chart scrolls the page on a phone (touch-pan-y, accounts); a sideways finger moves
          the crosshair, and when the browser takes the swipe for the page it cancels the pointer */}
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={name} className="block max-w-full touch-pan-y select-none"
        data-tip="chart" onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} onPointerCancel={() => setHover(null)}>
        {yLabels.map((tick) => (
          <g key={tick.v}>
            {tick.v !== 0 && (
              <line x1={PAD.l} y1={yp(tick.v)} x2={W - PAD.r} y2={yp(tick.v)} stroke="currentColor" strokeOpacity="0.15" strokeDasharray="4 4" />
            )}
            {!covers(yp(tick.v)) && (
              <text x={PAD.l - 6} y={yp(tick.v) + 4} textAnchor="end" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-tick>
                {tick.text}
              </text>
            )}
          </g>
        ))}
        {joined.map((r) => ttm
          ? <path key={`a-${r.from}`} d={r.curveArea} style={{ fill: color.fill }} />
          : <polygon key={`a-${r.from}`} points={r.area} style={{ fill: color.fill }} />)}
        {/* zero: the floor of an all-positive chart, a line across the middle when the values change sign */}
        <line x1={PAD.l} y1={y0} x2={W - PAD.r} y2={y0} stroke="currentColor" strokeOpacity={sc.zero ? 0.6 : 0.3} data-zero={sc.zero ? 'inside' : 'floor'} />
        <ValueMarkLines marks={placed} x1={PAD.l} x2={W - PAD.r} colors={[color]} />
        <ValueMarkLabels marks={placed} x={PAD.l - 6} size={FS} colors={[color]} />
        {joined.map((r) => ttm ? (
          <path key={`l-${r.from}`} d={r.curve} fill="none" style={{ stroke: color.line }} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" data-ttm-line data-run={r.from} />
        ) : (
          <polyline key={`l-${r.from}`} points={r.pts} fill="none" style={{ stroke: color.line }} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" data-run={r.from} />
        ))}
        {/* the smooth TTM line has a dot only at its newest point */}
        {ttm && <circle cx={xs[xs.length - 1]} cy={yp(last.value)} r="3" style={{ fill: color.line }} />}
        {/* a TTM run of one point has no line: its dot keeps it in sight */}
        {ttm && runs.filter((r) => r.to === r.from && r.to !== valid.length - 1).map((r) => (
          <circle key={`d-${r.from}`} cx={xs[r.from]} cy={ys[r.from]} r="3" style={{ fill: color.line }} data-lone />
        ))}
        {/* a derived point (Q4 as the year minus nine months) is hollow; the tip says how it was derived */}
        {!ttm && valid.map((d, i) =>
          d.derived ? (
            <circle key={d.periodKey} cx={xs[i]} cy={yp(d.value)} r="3" fill="none" style={{ stroke: color.line }} strokeWidth="1.5" data-derived={d.derived} />
          ) : (
            <circle key={d.periodKey} cx={xs[i]} cy={yp(d.value)} r="3" style={{ fill: color.line }} />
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
            <circle cx={xs[hover!]} cy={yp(hp.value)} r="4.5" style={{ fill: color.line }} />
          </g>
        )}
      </svg>
      {hp && (
        // one line over the head of the chart, so the line under the pointer stays in sight (accounts)
        <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-xs shadow dark:border-slate-700 dark:bg-slate-800"
          style={{ left: Math.max(0, Math.min(xs[hover!]! - 70, W - 160)) }} data-chart-tip>
          <span className="num font-semibold">{compact(hp.value, unit, currency)}</span>{' '}
          <span className={MUTED}>{basis ? `${hp.label} ${basis}` : hp.label}</span>
          {hp.derived && <span className={`block ${MUTED}`}>{derivedText(hp.derived)}</span>}
        </div>
      )}
    </div>
  );
}
