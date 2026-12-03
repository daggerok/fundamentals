/// <reference lib="esnext" />
// What the dashboard says when a mode or a section has nothing to draw (UI review U12): the interim mode needs 6-K
// reports, a section without data keeps its head and one line, the metrics a company does not report are named

/** the company files 6-K interim reports, so mode I can have data; with no company loaded yet every mode is open */
export const hasInterimReports = (forms: readonly string[] | null | undefined): boolean => !forms || forms.includes('6-K');

/** why a section is empty: no 6-K reports at all in mode I, or none of its metrics in this mode */
export const emptyReason = (mode: string, interim: boolean): 'no-interim' | 'no-data' => (mode === 'I' && !interim ? 'no-interim' : 'no-data');

/** the metrics with data, in their order, and the names of the ones without */
export function splitByData<T extends { label: string }>(metrics: readonly T[], has: (m: T) => boolean): { shown: T[]; missing: string[] } {
  const shown: T[] = [];
  const missing: string[] = [];
  for (const m of metrics) (has(m) ? shown.push(m) : missing.push(m.label));
  return { shown, missing };
}
