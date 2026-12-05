/// <reference lib="esnext" />
// The Data chip of the company header (owner 2026-12-05: "why we see Data CACHE? can't we use some more accurate date?
// of date when we have done fetch for that data or date of some data report was used?"): the date of the newest SEC
// filing the numbers come from, with its form. The chip says that report, the As of stamp at the right end says when we
// fetched it (the cache wrapper's `updated`, or now in LIVE mode), the chip's tooltip says both and the source

export type DataStamp = {
  source: 'cache' | 'live';
  /** the chip's text: `SEC 10-K 2026-11-01`; empty without a dated fact (the chip then names the source) */
  value: string;
  /** when we fetched the facts from SEC, an ISO time; null for a cache file without one */
  fetchedAt: string | null;
  /** the newest filing of the facts; null without a dated fact */
  filing: { form: string; filed: string; end?: string } | null;
};

/**
 * What the Data chip shows: the newest filing (app/provenance.ts newestFiling), the source and the fetch time. In LIVE
 * mode the fetch time is `now` unless the company carries one.
 */
export function dataStamp(
  filing: { filed: string; form: string; end?: string } | null | undefined,
  source: 'cache' | 'live',
  fetchedAt?: string | null,
  now: () => Date = () => new Date(),
): DataStamp {
  const fetched = fetchedAt && Number.isFinite(Date.parse(fetchedAt)) ? fetchedAt : source === 'live' ? now().toISOString() : null;
  if (!filing?.filed) return { source, value: '', fetchedAt: fetched, filing: null };
  const value = ['SEC', filing.form, filing.filed].filter(Boolean).join(' ');
  return { source, value, fetchedAt: fetched, filing: { form: filing.form, filed: filing.filed, ...(filing.end ? { end: filing.end } : {}) } };
}
