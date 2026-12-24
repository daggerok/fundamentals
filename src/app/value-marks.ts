/// <reference lib="esnext" />
// The marked values of a chart (owner 2026-12-24: "draw additional line with current value in the color of the charts
// and exact value must be placed on a Y axe", "with grey colors i want to see min and max values on Y axe"): the newest
// value of every series, and the lowest and highest value of the whole chart. Drawn by ui/ValueMarks.tsx

export type ValueMark = {
  kind: 'now' | 'min' | 'max';
  v: number;
  /** the value as the axis says it */
  text: string;
  /** the series of a `now` mark; min and max are of the whole chart */
  series: number | null;
};

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * the marks of a chart: a `now` per series with a value, then min and max over all series. A min or max that reads the
 * same as a current value is left out (only the coloured one shows), and so is a max that reads the same as the min
 */
export function valueMarks(series: ReadonlyArray<ReadonlyArray<number | null>>, text: (v: number, series: number | null) => string): ValueMark[] {
  const marks: ValueMark[] = [];
  series.forEach((values, i) => {
    const own = values.filter(isNum);
    if (own.length) {
      const v = own[own.length - 1]!;
      marks.push({ kind: 'now', v, text: text(v, i), series: i });
    }
  });
  const all = series.flatMap((values) => values.filter(isNum));
  if (!all.length) return marks;
  (['min', 'max'] as const).forEach((kind) => {
    const v = kind === 'min' ? Math.min(...all) : Math.max(...all);
    const said = text(v, null);
    if (!marks.some((m) => m.text === said)) marks.push({ kind, v, text: said, series: null });
  });
  return marks;
}

/**
 * where the labels of the marks stand, in the order of `ys` (their true y): at their value, pushed apart to at least
 * `gap` from each other, and back up when that runs past `bottom`
 */
export function labelPositions(ys: readonly number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a]! - ys[b]!);
  const out = ys.slice();
  let floor = top;
  order.forEach((i) => {
    out[i] = Math.max(ys[i]!, floor);
    floor = out[i]! + gap;
  });
  let ceiling = bottom;
  for (let k = order.length - 1; k >= 0; k--) {
    const i = order[k]!;
    out[i] = Math.min(out[i]!, ceiling);
    ceiling = out[i]! - gap;
  }
  return out;
}

/** a tick label that would run into a mark's label, and is left out */
export const coveredTick = (y: number, labels: readonly number[], gap: number): boolean => labels.some((l) => Math.abs(l - y) < gap);
