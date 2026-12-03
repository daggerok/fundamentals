/// <reference lib="esnext" />
// What the head of a metric chart says next to its name (UI review U22): the latest value and its change against the
// same period a year before (`$416.16B +6.4%`). A percent metric changes by points, the others by percent; no change
// when there is no period a year before or its value is zero or negative (the percent of a negative base has no sign
// worth reading, F17)
import { yearEarlier } from './quarters';

export type ChartPoint = { periodKey: string; value: number | null };
export type Change = { value: number; kind: 'pct' | 'pp'; from: string };

const DAY_MS = 86_400_000;
/** the length of an interim column (`end|start`) in days, null for a plain end date */
const span = (key: string): number | null => {
  const [end, start] = key.split('|');
  if (!start || start === 'FY') return null;
  return (Date.parse(end!) - Date.parse(start)) / DAY_MS;
};

export function latestChange(points: readonly ChartPoint[], unit: string): Change | null {
  const valid = points.filter((p): p is { periodKey: string; value: number } => typeof p.value === 'number' && Number.isFinite(p.value));
  const last = valid[valid.length - 1];
  if (!last) return null;
  // an interim column compares with one of the same length (six months with six months)
  const own = span(last.periodKey);
  const peers = valid.filter((p) => own === null ? span(p.periodKey) === null : Math.abs((span(p.periodKey) ?? -999) - own) <= 15);
  const key = yearEarlier(peers.map((p) => p.periodKey), last.periodKey);
  const prev = peers.find((p) => p.periodKey === key);
  if (!prev) return null;
  if (unit === '%') return { value: last.value - prev.value, kind: 'pp', from: prev.periodKey };
  if (!(prev.value > 0)) return null;
  return { value: ((last.value - prev.value) / prev.value) * 100, kind: 'pct', from: prev.periodKey };
}
