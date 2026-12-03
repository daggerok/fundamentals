/// <reference lib="esnext" />
// The value axis and the period labels of a metric chart (UI review U21, U23): ticks on 1, 2, 5 steps, a floor at zero
// for values that are all positive (no made-up negative tick under them), a ceiling at zero for values that are all
// negative, and zero itself always on the axis, so a series that changes sign gets a zero line and an area filled
// toward it. fundamentals' own: accounts LineChart labels the lowest, middle and highest values instead
// (accounts playbook, section 2, line chart)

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
 * the points that get a period label under a chart: counted back from the newest, so the latest period always has its
 * label, every `step` points so two labels never touch (`labelWidth` is the widest label in px)
 */
export function xLabelIndexes(count: number, plotWidth: number, labelWidth: number, gap = 8): number[] {
  if (count <= 0) return [];
  if (count === 1) return [0];
  const spacing = plotWidth / (count - 1);
  const step = Math.max(1, Math.ceil((labelWidth + gap) / Math.max(spacing, 1e-9)));
  const out: number[] = [];
  for (let i = count - 1; i >= 0; i -= step) out.unshift(i);
  return out;
}
