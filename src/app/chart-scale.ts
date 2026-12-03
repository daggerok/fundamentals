/// <reference lib="esnext" />
// The value axis and the period labels of a metric chart (UI review U21, U23): ticks on 1, 2, 5 steps, a floor at zero
// for values that are all positive (no made-up negative tick under them), a ceiling at zero for values that are all
// negative, and zero itself always on the axis, so a series that changes sign gets a zero line and an area filled
// toward it. The points sit by their period on a time axis and get labels counted back from the newest.
// fundamentals' own: accounts LineChart labels the lowest, middle and highest values and evenly spaced points instead
// (accounts playbook, section 2, line chart); a money axis from zero on round steps reads better for statements

/** the nice step (1, 2 or 5 times a power of ten) at or above `rough` */
export function niceStep(rough: number): number {
  if (!(rough > 0) || !Number.isFinite(rough)) return 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const f = rough / power;
  return (f <= 1 + 1e-9 ? 1 : f <= 2 + 1e-9 ? 2 : f <= 5 + 1e-9 ? 5 : 10) * power;
}

export type Scale = {
  /** bottom and top of the axis, both on a tick */
  min: number;
  max: number;
  /** bottom to top, zero among them */
  ticks: number[];
  /** some values are below zero: the chart draws a zero line and fills toward it */
  zero: boolean;
};

/** the value axis of a series: zero always inside, about `target` steps, every tick a multiple of the step */
export function chartScale(values: readonly number[], target = 5): Scale {
  const finite = values.filter((v) => Number.isFinite(v));
  const lo = Math.min(0, ...finite);
  let hi = Math.max(0, ...finite);
  if (lo === hi) hi = lo + 1;
  const step = niceStep((hi - lo) / target);
  const first = Math.floor(lo / step + 1e-9);
  const last = Math.ceil(hi / step - 1e-9);
  // toPrecision drops the float noise of k * step (0.30000000000000004)
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
  return { min: ticks[0]!, max: ticks[ticks.length - 1]!, ticks, zero: ticks[0]! < 0 };
}

/**
 * where each period sits on a chart's time axis, 0 for the oldest and 1 for the newest, by the end date its key starts
 * with (`2026-06-27`, `2026-06-27|FY`, `2026-06-27|2026-01-01`): a run of years a company did not report stays a gap
 * instead of being squeezed out (JPM share buybacks). By the index when a key has no date or all share one
 */
export function periodPositions(keys: readonly string[]): number[] {
  if (keys.length <= 1) return keys.map(() => 0);
  const times = keys.map((k) => Date.parse(String(k).split('|')[0]!));
  const lo = Math.min(...times);
  const hi = Math.max(...times);
  if (times.some((t) => !Number.isFinite(t)) || !(hi > lo)) return keys.map((_, i) => i / (keys.length - 1));
  return times.map((t) => (t - lo) / (hi - lo));
}

/**
 * the points that get a period label under a chart, `xs` their x in px, oldest first: counted back from the newest, so
 * the latest period always has its label, and a point gets one only when it is at least a label and a gap left of the
 * last labelled one, so two labels never touch (`labelWidth` is the widest label in px)
 */
export function xLabelIndexes(xs: readonly number[], labelWidth: number, gap = 8): number[] {
  if (!xs.length) return [];
  const out = [xs.length - 1];
  let at = xs[xs.length - 1]!;
  for (let i = xs.length - 2; i >= 0; i--) {
    if (at - xs[i]! + 1e-6 < labelWidth + gap) continue;
    out.unshift(i);
    at = xs[i]!;
  }
  return out;
}

/** the point nearest to `x` (a pointer over the chart), by the points' own x, oldest first */
export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i]! - x) < Math.abs(xs[best]! - x)) best = i;
  return best;
}
