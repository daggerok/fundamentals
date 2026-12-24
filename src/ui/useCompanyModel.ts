/// <reference lib="esnext" />
// What the dashboard of a company is drawn from, worked out of its facts (moved out of ui/App.tsx for the embed mode,
// ui/EmbedApp.tsx, rules/reusable-components.md): the facts processed in the page's mode, the other modes on demand, the
// fiscal year end and the newest filing of the header, which periods the company reports and the verdict of each row
import { useMemo } from 'react';
import { attempt, type Attempt } from '../app/attempt';
import type { Mode } from '../app/prefs';
import { hasQuarterlyReports, pageMode } from '../app/period';
import { proc, type Processed } from '../app/process';
import { fiscalYearEnd, newestFiling } from '../app/provenance';
import { freshInterim } from '../app/section-data';
import { newestEnd, verdictOf, type VerdictResult } from '../app/verdict';
import { normalizeFacts, type ReportingInfo } from '../data-utils';

export type CompanyModel = {
  /** the mode the page draws: the chosen one, or Annual when the company has not got it (app/period.ts pageMode) */
  mode: Mode;
  /** the facts processed in the page's mode; null without facts, `error` when they could not be processed (U14) */
  processed: Attempt<Processed> | null;
  pd: Processed | null;
  /** the company in another mode, for a chart's own period (ui/ChartGrid.tsx) */
  procIn: (m: Mode) => Processed | null;
  /** the newest fiscal year end of the company header (U4) */
  fye: string | null | undefined;
  /** the newest filing, the date of the data in the As of tooltip */
  filing: { filed: string; form: string } | null | undefined;
  reporting: ReportingInfo | null;
  /** recent 6-K reports: Quarters of a company with no 10-Q (app/section-data.ts freshInterim) */
  interim: boolean;
  /** Quarters and TTM need 10-Q reports: a 6-K filer has none */
  quarterly: boolean;
  /** the verdict of a row (good, so-so, weak), the same in every period (app/verdict.ts), worked out once per row */
  verdictFor: (key: string) => VerdictResult;
  /** the end of the newest column the verdicts judge, for the old numbers notice (ui/OldDataNotice.tsx) */
  newest: string | undefined;
};

export function useCompanyModel(factsCache: any, chosen: Mode, preferUsd: boolean, ticker: string | undefined, sic: string | undefined): CompanyModel {
  // computed once per facts, mode and currency preference. An unexpected shape of the facts that makes it throw shows the
  // red notice instead of a blank page (U14)
  const asked = useMemo(
    () => (factsCache ? attempt(() => proc(normalizeFacts(factsCache), chosen, preferUsd, ticker, sic)) : null),
    [factsCache, chosen, preferUsd, ticker, sic],
  );
  // which periods the company reports (the forms are the same in every mode); a mode it has not got draws Annual
  const forms = asked?.value?.reporting.availableForms;
  const interim = useMemo(() => (factsCache ? attempt(() => freshInterim(normalizeFacts(factsCache))).value ?? false : true), [factsCache]);
  const quarterly = hasQuarterlyReports(forms);
  const mode = pageMode(chosen, { interim, quarterly });
  const processed = useMemo(
    () => (mode === chosen || !factsCache ? asked : attempt(() => proc(normalizeFacts(factsCache), mode, preferUsd, ticker, sic))),
    [asked, mode, chosen, factsCache, preferUsd, ticker, sic],
  );
  const pd = processed?.value ?? null;
  // the company in every mode, each derived once per facts: the page's mode is `processed` above, the others when a
  // chart's own period (owner 2026-12-04: Annual in the big view of a chart on a quarterly page, ui/ChartGrid.tsx) or a
  // verdict (annual and quarterly, app/verdict.ts) first asks; null when it throws
  const modes = useMemo(() => {
    const done = new Map<Mode, Processed | null>();
    const get = (m: Mode): Processed | null => {
      if (!done.has(m)) done.set(m, factsCache ? attempt(() => proc(normalizeFacts(factsCache), m, preferUsd, ticker, sic)).value ?? null : null);
      return done.get(m)!;
    };
    return { done, get };
  }, [factsCache, preferUsd, ticker, sic]);
  const procIn = useMemo(() => {
    if (pd) modes.done.set(mode, pd);
    return (m: Mode): Processed | null => (m === mode ? pd : modes.get(m));
  }, [pd, mode, modes]);
  const reporting: ReportingInfo | null = pd?.reporting ?? null;
  const fye = useMemo(() => (factsCache ? attempt(() => fiscalYearEnd(normalizeFacts(factsCache))).value : null), [factsCache]);
  const filing = useMemo(() => (factsCache ? attempt(() => newestFiling(normalizeFacts(factsCache))).value : null), [factsCache]);
  const verdictFor = useMemo(() => {
    const done = new Map<string, VerdictResult>();
    return (key: string): VerdictResult => {
      if (!done.has(key)) done.set(key, verdictOf(key, { annual: modes.get('Y'), quarterly: quarterly ? modes.get('Q') : null }));
      return done.get(key)!;
    };
  }, [modes, quarterly]);
  const newest = useMemo(() => newestEnd({ annual: modes.get('Y'), quarterly: quarterly ? modes.get('Q') : null }), [modes, quarterly]);
  return { newest, mode, processed, pd, procIn, fye, filing, reporting, interim, quarterly, verdictFor };
}
