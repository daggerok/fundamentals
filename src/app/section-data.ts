/// <reference lib="esnext" />
// What the dashboard says when a section has nothing to draw (UI review U12): the interim mode needs 6-K reports (a
// company without them draws Annual, app/period.ts pageMode), a section without data keeps its head and one line, the
// metrics a company does not report are named

/** the company files 6-K interim reports, so mode I can have data; with no company loaded yet every mode is open */
export const hasInterimReports = (forms: readonly string[] | null | undefined): boolean => !forms || forms.includes('6-K');

/** the metrics with data, in their order, and the names of the ones without */
export function splitByData<T extends { label: string }>(metrics: readonly T[], has: (m: T) => boolean): { shown: T[]; missing: string[] } {
  const shown: T[] = [];
  const missing: string[] = [];
  for (const m of metrics) (has(m) ? shown.push(m) : missing.push(m.label));
  return { shown, missing };
}
