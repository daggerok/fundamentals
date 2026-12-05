/// <reference lib="esnext" />
// What the dashboard says when a section has nothing to draw (UI review U12): Quarters of a foreign company are its
// recent 6-K reports (freshInterim; without them it draws Annual, app/period.ts pageMode), a section without data keeps its head and one line, the
// metrics a company does not report are named

/** the newest 6-K period may be this far behind the company's newest fact and still count as recent (owner 2026-12-04:
 * TSM's 6-K data in SEC ends 2021-06, two points on a chart; SHEL, BP, TTE, AEM, BNS run to 2025-26) */
export const INTERIM_FRESH_MONTHS = 18;
/** and it needs this many periods to draw a line worth reading */
export const INTERIM_MIN_PERIODS = 4;

type Facts = Record<string, Record<string, { units?: Record<string, ReadonlyArray<{ form?: string; end?: string }>> }>>;

/** the company's 6-K data is recent and long enough to be its quarters (app/period.ts pageMode): at least 4 distinct 6-K
 * period ends, the newest within 18 months of the newest fact of any form; with no facts yet every period is open */
export function freshInterim(facts: Facts | null | undefined): boolean {
  if (!facts) return true;
  const sixK = new Set<string>();
  let newest = '';
  Object.values(facts).forEach((tags) => Object.values(tags ?? {}).forEach((tag) => Object.values(tag?.units ?? {}).forEach((rows) => rows.forEach((r) => {
    if (!r.end) return;
    if (r.end > newest) newest = r.end;
    if (r.form === '6-K') sixK.add(r.end);
  }))));
  if (sixK.size < INTERIM_MIN_PERIODS) return false;
  const last = Array.from(sixK).sort().pop()!;
  const limit = new Date(`${newest}T00:00:00Z`);
  limit.setUTCMonth(limit.getUTCMonth() - INTERIM_FRESH_MONTHS);
  return last >= limit.toISOString().slice(0, 10);
}

/** the metrics with data, in their order, and the names of the ones without */
export function splitByData<T extends { label: string }>(metrics: readonly T[], has: (m: T) => boolean): { shown: T[]; missing: string[] } {
  const shown: T[] = [];
  const missing: string[] = [];
  for (const m of metrics) (has(m) ? shown.push(m) : missing.push(m.label));
  return { shown, missing };
}
