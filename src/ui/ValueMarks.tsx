/// <reference lib="esnext" />
// The current, lowest and highest values of a chart (app/value-marks.ts): a level line across the plot and the exact
// value on the Y axis, the current one in its line's colour, min and max in grey. Shared by the section charts and the
// Compare charts, tiles and big view alike
import * as React from 'react';
import { coveredTick, labelPositions, type ValueMark } from '../app/value-marks';

/** the colour of a series' line and of its text */
export type MarkColor = { line: string; ink: string };

/** the height a label takes on the axis */
const GAP = 12;
const GREY = 'fill-slate-500 dark:fill-slate-400';
const GREY_LINE = 'stroke-slate-500 dark:stroke-slate-400';
/** dotted, so a level line stays quieter than the data (owner 2026-12-24) */
const DOTS = '1 3';

/** the marks placed on a plot from `top` to `bottom`, and whether a tick label at `y` must give way */
export function placeMarks(marks: readonly ValueMark[], yp: (v: number) => number, top: number, bottom: number) {
  const ys = marks.map((m) => yp(m.v));
  const labels = labelPositions(ys, GAP, top, bottom);
  return { placed: marks.map((m, i) => ({ ...m, y: ys[i]!, labelY: labels[i]! })), covers: (y: number) => coveredTick(y, labels, GAP) };
}

type Placed = ReturnType<typeof placeMarks>['placed'];

/** the level lines, under the series */
export function ValueMarkLines({ marks, x1, x2, colors }: { marks: Placed; x1: number; x2: number; colors: readonly MarkColor[] }) {
  return (
    <>
      {marks.map((m) => (
        <line key={`${m.kind}-${m.series}`} x1={x1} x2={x2} y1={m.y} y2={m.y} strokeWidth="1" strokeDasharray={DOTS} data-mark={m.kind}
          {...(m.series === null
            ? { className: GREY_LINE, strokeOpacity: 0.8 }
            : { style: { stroke: colors[m.series]!.line } })} />
      ))}
    </>
  );
}

/** the exact values on the axis, right-aligned at `x` */
export function ValueMarkLabels({ marks, x, size, colors }: { marks: Placed; x: number; size: number; colors: readonly MarkColor[] }) {
  return (
    <>
      {marks.map((m) => (
        <text key={`${m.kind}-${m.series}`} x={x} y={m.labelY + 4} textAnchor="end" fontSize={size} fontWeight="600" data-mark-label={m.kind}
          {...(m.series === null ? { className: GREY } : { style: { fill: colors[m.series]!.ink } })}>
          {m.text}
        </text>
      ))}
    </>
  );
}
