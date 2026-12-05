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
 * the runs of a line without a gap, as index ranges [start, end] inclusive, by the end date each key starts with: a gap
 * is a step of more than 1.5x the median step between neighbours (a missing year or quarter; a 52/53-week year end or a
 * fiscal year change of a few months is no gap). One run over all for fewer than 3 points or a key without a date
 */
export function lineRuns(keys: readonly string[]): Array<[number, number]> {
  const n = keys.length;
  const all: Array<[number, number]> = [[0, Math.max(0, n - 1)]];
  if (n < 3) return all;
  const times = keys.map((k) => Date.parse(String(k).split('|')[0]!));
  if (times.some((t) => !Number.isFinite(t))) return all;
  const steps = times.slice(1).map((t, i) => t - times[i]!);
  const sorted = [...steps].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  const runs: Array<[number, number]> = [];
  let start = 0;
  for (let i = 1; i < n; i++) {
    if (steps[i - 1]! > 1.5 * median) {
      runs.push([start, i - 1]);
      start = i;
    }
  }
  runs.push([start, n - 1]);
  return runs;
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

/**
 * An SVG path through the points as a smooth line that never swings past them (monotone cubic, Fritsch and Carlson): a
 * rise stays a rise between two points and a flat run stays flat, so the TTM line of a Q mode chart reads smooth without
 * a made-up peak or dip. Two points give a straight line
 */
export function smoothPath(xs: readonly number[], ys: readonly number[]): string {
  const n = Math.min(xs.length, ys.length);
  if (n === 0) return '';
  const r = (v: number) => Math.round(v * 100) / 100;
  if (n < 3) return xs.slice(0, n).map((x, i) => `${i ? 'L' : 'M'}${r(x)},${r(ys[i]!)}`).join(' ');
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(xs[i + 1]! - xs[i]!);
    slope.push(dx[i]! === 0 ? 0 : (ys[i + 1]! - ys[i]!) / dx[i]!);
  }
  // the tangent at each point: zero at a peak or a dip, else the weighted harmonic mean of the slopes around it
  const m: number[] = [slope[0]!];
  for (let i = 1; i < n - 1; i++) {
    const a = slope[i - 1]!;
    const b = slope[i]!;
    if (a * b <= 0) m.push(0);
    else {
      const w1 = 2 * dx[i]! + dx[i - 1]!;
      const w2 = dx[i]! + 2 * dx[i - 1]!;
      m.push((w1 + w2) / (w1 / a + w2 / b));
    }
  }
  m.push(slope[n - 2]!);
  let d = `M${r(xs[0]!)},${r(ys[0]!)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i]! / 3;
    d += ` C${r(xs[i]! + h)},${r(ys[i]! + m[i]! * h)} ${r(xs[i + 1]! - h)},${r(ys[i + 1]! - m[i + 1]! * h)} ${r(xs[i + 1]!)},${r(ys[i + 1]!)}`;
  }
  return d;
}
