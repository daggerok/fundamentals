/// <reference lib="esnext" />
// The company on screen (UI review U34): its header card, then one card per statement section (ui/SectionCard.tsx);
// `header` false: the sections only (the embed with head=0, app/embed.ts)
// It stays while another company loads or after one failed, dimmed (U8, U13); the provenance tooltip of a table cell
// gets the mouse events of the whole dashboard, so a hover draws no table again (F16, ui/CellTipHost.tsx)
import * as React from 'react';
import type { Lang } from '../app/i18n';
import { edgarUrl } from '../app/load-error';
import type { Mode, View } from '../app/prefs';
import type { Processed } from '../app/process';
import type { Company } from '../app/sec-client';
import { sectionsFor } from '../app/statements';
import type { CellTipApi } from './CellTipHost';
import type { VerdictResult } from '../app/verdict';
import type { ProcIn } from './ChartGrid';
import { CompanyHeader } from './CompanyHeader';
import { SectionCard } from './SectionCard';
import { OldDataNotice } from './OldDataNotice';
import type { Scorecard, StarScore } from '../app/scorecard';

export function Dashboard({ company, pd, fiscalYearEnd, newestFiling, mode, view, interim, quarterly, procIn, verdictFor, lang, dim, busy, tipApi, onCompare, scorecard, stars, verdictOpen, onVerdict, header = true, newest }: {
  company: Company;
  pd: Processed;
  fiscalYearEnd: string | null;
  /** the newest filing of the facts (app/provenance.ts newestFiling) */
  newestFiling: { filed: string; form: string; end?: string } | null;
  mode: Mode;
  view: View;
  interim: boolean;
  /** the company files 10-Q reports (app/period.ts) */
  quarterly: boolean;
  /** the company in another mode, for a chart's own period (ui/ChartGrid.tsx) */
  procIn: ProcIn;
  /** the verdict of a row of this company (app/verdict.ts), worked out once per row */
  verdictFor: (key: string) => VerdictResult;
  lang: Lang;
  /** another company loads or the last search failed */
  dim: boolean;
  busy: boolean;
  tipApi: React.RefObject<CellTipApi | null>;
  /** opens Compare mode with this company (U24) */
  onCompare?: () => void;
  /** the company verdict (app/scorecard.ts, App works it out once per company) for the header chip */
  scorecard?: Scorecard | null;
  /** the stars of every chart on the page (app/scorecard.ts starScore over ui/rows.ts pageVerdicts), after the chip */
  stars?: StarScore | null;
  /** the verdict panel is open (ui/VerdictPanel.tsx); the embed mode has no panel and no chip */
  verdictOpen?: boolean;
  onVerdict?: () => void;
  /** the company header card above the sections */
  header?: boolean;
  /** the end of the newest column (ui/useCompanyModel.ts) */
  newest: string | undefined;
}) {
  const ticker = company.ticker ?? '';
  return (
    <div
      data-dashboard
      className={`flex flex-col gap-4 lg:gap-6 animate-fade-in transition-opacity ${dim ? 'opacity-50' : ''}`}
      aria-busy={busy}
      onMouseOver={(e) => tipApi.current?.over(e)}
      onMouseOut={(e) => tipApi.current?.out(e)}
      onClick={(e) => tipApi.current?.click(e)}
    >
      {header && <CompanyHeader company={company} industry={pd.industry} fiscalYearEnd={fiscalYearEnd} newestFiling={newestFiling} currency={pd.primaryCurrency} filingsUrl={edgarUrl(company.cik)} lang={lang} onCompare={onCompare} scorecard={scorecard} stars={stars} verdictOpen={verdictOpen} onVerdict={onVerdict} />}
      <OldDataNotice newest={newest} lang={lang} />
      {/* a bank, an insurer and a REIT get their own rows (F17, app/statements.ts INDUSTRY_SECTIONS) */}
      {sectionsFor(pd.industry.kind).map((section) => (
        <SectionCard key={section.title} section={section} pd={pd} mode={mode} view={view} interim={interim} quarterly={quarterly} procIn={procIn} verdictFor={verdictFor} ticker={ticker} lang={lang} />
      ))}
    </div>
  );
}
