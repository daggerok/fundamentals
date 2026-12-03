/// <reference lib="esnext" />
// The company on screen (UI review U34): its header card, then one card per statement section (ui/SectionCard.tsx).
// It stays while another company loads or after one failed, dimmed (U8, U13); the provenance tooltip of a table cell
// gets the mouse events of the whole dashboard, so a hover draws no table again (F16, ui/CellTipHost.tsx)
import * as React from 'react';
import type { Lang } from '../app/i18n';
import { edgarUrl } from '../app/load-error';
import type { Mode, View } from '../app/prefs';
import type { Processed } from '../app/process';
import type { Company } from '../app/sec-client';
import { SEC } from '../app/statements';
import type { CellTipApi } from './CellTipHost';
import { CompanyHeader } from './CompanyHeader';
import { SectionCard } from './SectionCard';

export function Dashboard({ company, pd, fiscalYearEnd, mode, view, interim, dark, lang, dim, busy, tipApi }: {
  company: Company;
  pd: Processed;
  fiscalYearEnd: string | null;
  mode: Mode;
  view: View;
  interim: boolean;
  dark: boolean;
  lang: Lang;
  /** another company loads or the last search failed */
  dim: boolean;
  busy: boolean;
  tipApi: React.RefObject<CellTipApi | null>;
}) {
  const ticker = company.ticker ?? '';
  return (
    <div
      className={`flex flex-col gap-4 lg:gap-6 animate-fade-in transition-opacity ${dim ? 'opacity-50' : ''}`}
      aria-busy={busy}
      onMouseOver={(e) => tipApi.current?.over(e)}
      onMouseOut={(e) => tipApi.current?.out(e)}
      onClick={(e) => tipApi.current?.click(e)}
    >
      <CompanyHeader company={company} fiscalYearEnd={fiscalYearEnd} currency={pd.primaryCurrency} filingsUrl={edgarUrl(company.cik)} lang={lang} dark={dark} />
      {SEC.map((section) => (
        <SectionCard key={section.title} section={section} pd={pd} mode={mode} view={view} interim={interim} dark={dark} ticker={ticker} lang={lang} />
      ))}
    </div>
  );
}
