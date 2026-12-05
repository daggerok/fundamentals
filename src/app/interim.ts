/// <reference lib="esnext" />
// The 6-K columns a foreign company shows under Quarters (owner 2026-12-04: Interim went under Quarters, and a chart of
// three-month, half-year and nine-month figures side by side was a saw): only the periods of one length, three months
// when there are enough of them, else half-years. A balance sheet column has the length of the period it joins
// (data-utils.ts periodInfos keys both `${end}|${start}`)

/** the days of a column keyed `${end}|${start}`, null for one without a start */
export function keyDays(key: string): number | null {
  const [end, start] = key.split('|');
  if (!end || !start) return null;
  return (Date.parse(end) - Date.parse(start)) / 86_400_000;
}

/** three months and half-years, each with its window of days */
const LENGTHS: ReadonlyArray<readonly [number, number]> = [[80, 100], [170, 200]];
/** a length needs this many columns to be drawn */
const ENOUGH = 4;

/** the columns of one length: three months when at least 4, else half-years when at least 4, else all of them */
export function pickInterimKeys(keys: readonly string[]): string[] {
  for (const [lo, hi] of LENGTHS) {
    const like = keys.filter((k) => { const d = keyDays(k); return d != null && d >= lo && d <= hi; });
    if (like.length >= ENOUGH) return like;
  }
  return [...keys];
}
