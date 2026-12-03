/// <reference lib="esnext" />
// The company header above the sections (UI review U4, financial review F16 and F18): which company, ticker, CIK, fiscal
// year end, currency, where the numbers come from (CACHE or LIVE) and when they were fetched, and a link to the
// company's filings on EDGAR. A card like the section cards (the accounts card look, accounts-playbook.md); the h2 is
// the page's company title
import * as React from 'react';
import { t } from '../app/i18n';
import type { Company } from '../app/sec-client';
import { Chip } from './Chip';
import { monthDay, stamp } from './format';

export const CompanyHeader = ({
  company,
  fiscalYearEnd,
  currency,
  filingsUrl,
  lang,
  dark,
  card,
}: {
  company: Company;
  /** the newest fiscal year end, YYYY-MM-DD (app/provenance.ts fiscalYearEnd) */
  fiscalYearEnd: string | null;
  currency: string | null;
  /** the company's filing index on EDGAR */
  filingsUrl: string;
  /** the language of the month name */
  lang: 'en' | 'ru';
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
        <Chip name="EDGAR" value={t('filings')} href={filingsUrl} title={t('The company filings on SEC EDGAR')} dark={dark} data="filings" />
        {fiscalYearEnd && (
          <Chip name={t('FY end')} value={monthDay(fiscalYearEnd, lang)} title={`${t('Fiscal year end; the newest one in the data:')} ${fiscalYearEnd}`} dark={dark} data="fye" />
        )}
        {currency && <Chip name={t('Currency')} value={currency} dark={dark} data="currency" />}
        {source && (
          <Chip name={t('Data')} value={source === 'cache' ? 'CACHE' : 'LIVE'} title={source === 'cache' ? t('The published cache of SEC companyfacts (data/fundamentals)') : t('Live from SEC companyfacts through the proxy')} dark={dark} data="source" />
        )}
        {when && <Chip name={source === 'live' ? t('Fetched') : t('Cache')} value={when} dark={dark} data="updated" />}
      </div>
    </section>
  );
};
