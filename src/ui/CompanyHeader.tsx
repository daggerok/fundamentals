/// <reference lib="esnext" />
// The company header above the sections (UI review U4, financial review F16 and F18): which company, ticker, CIK, fiscal
// year end, currency, where the numbers come from (CACHE or LIVE) and when they were fetched, and a link to the
// company's filings on EDGAR. A card like the section cards (the accounts card look, accounts-playbook.md); the h2 is
// the page's company title
import * as React from 'react';
import type { Company } from '../app/sec-client';
import { Chip } from './Chip';
import { monthDay, stamp } from './format';

export const CompanyHeader = ({
  company,
  fiscalYearEnd,
  currency,
  filingsUrl,
  lang,
  tr,
  dark,
  card,
}: {
  company: Company;
  /** the newest fiscal year end, YYYY-MM-DD (app/provenance.ts fiscalYearEnd) */
  fiscalYearEnd: string | null;
  currency: string | null;
  /** the company's filing index on EDGAR */
  filingsUrl: string;
  lang: 'en' | 'ru';
  /** the app's translation of a key */
  tr: (key: string) => string;
  dark: boolean;
  /** the class of the section cards */
  card: string;
}) => {
  const source = company.source;
  const when = company.updated ? stamp(company.updated) : null;
  return (
    <section className={`${card} border rounded-xl shadow-lg px-4 py-3`} aria-labelledby="company-title" data-company-header>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="company-title" className="text-lg font-bold leading-tight min-w-0 break-words">
          {company.title}
        </h2>
        <span className={`text-sm font-semibold ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{company.ticker}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Chip name="CIK" value={company.cik} dark={dark} data="cik" />
        <Chip name="EDGAR" value={tr('co.filings')} href={filingsUrl} title={tr('co.filings.tip')} dark={dark} data="filings" />
        {fiscalYearEnd && (
          <Chip name={tr('co.fye')} value={monthDay(fiscalYearEnd, lang)} title={`${tr('co.fye.tip')} ${fiscalYearEnd}`} dark={dark} data="fye" />
        )}
        {currency && <Chip name={tr('co.currency')} value={currency} dark={dark} data="currency" />}
        {source && (
          <Chip name={tr('co.source')} value={source === 'cache' ? 'CACHE' : 'LIVE'} title={tr(`co.source.${source}`)} dark={dark} data="source" />
        )}
        {when && <Chip name={tr(source === 'live' ? 'co.fetched' : 'co.updated')} value={when} dark={dark} data="updated" />}
      </div>
    </section>
  );
};
