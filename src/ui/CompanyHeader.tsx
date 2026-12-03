/// <reference lib="esnext" />
// The company header above the sections (UI review U4, financial review F16 and F18): which company, ticker, CIK, fiscal
// year end, currency, where the numbers come from (CACHE or LIVE) and when they were fetched, and a link to the
// company's filings on EDGAR, and its scores and valuation in the Stocks app (ui/StocksLink.tsx). A card like the section cards (.card, the accounts card look); the h2 is
// the page's company title. The industry (F17) as a chip, and a line under the chips when the statements are not the
// industrial ones (ui/IndustryChip.tsx)
import * as React from 'react';
import { t } from '../app/i18n';
import type { IndustryKind } from '../app/industry';
import type { Company } from '../app/sec-client';
import { Chip } from './Chip';
import { IndustryChip, IndustryNote } from './IndustryChip';
import { monthDay, stamp } from './format';
import { StocksLink } from './StocksLink';

export const CompanyHeader = ({
  company,
  industry,
  fiscalYearEnd,
  currency,
  filingsUrl,
  lang,
  onCompare,
}: {
  company: Company;
  /** the industry whose statements are shown (app/industry.ts); none in Compare */
  industry?: IndustryKind;
  /** the newest fiscal year end, YYYY-MM-DD (app/provenance.ts fiscalYearEnd) */
  fiscalYearEnd: string | null;
  currency: string | null;
  /** the company's filing index on EDGAR */
  filingsUrl: string;
  /** the language of the month name */
  lang: 'en' | 'ru';
  /** opens Compare mode with this company (U24) */
  onCompare?: () => void;
}) => {
  const source = company.source;
  const when = company.updated ? stamp(company.updated) : null;
  return (
    <section className="card" aria-labelledby="company-title" data-company-header>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id="company-title" className="text-lg font-bold leading-tight min-w-0 break-words">
          {company.title}
        </h2>
        <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">{company.ticker}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Chip name="CIK" value={company.cik} data="cik" />
        <Chip name="EDGAR" value={t('filings')} href={filingsUrl} title={t('The company filings on SEC EDGAR')} data="filings" />
        {fiscalYearEnd && (
          <Chip name={t('FY end')} value={monthDay(fiscalYearEnd, lang)} title={`${t('Fiscal year end; the newest one in the data:')} ${fiscalYearEnd}`} data="fye" />
        )}
        {currency && <Chip name={t('Currency')} value={currency} data="currency" />}
        {industry && <IndustryChip industry={industry} description={company.sicDescription} />}
        {source && (
          <Chip name={t('Data')} value={source === 'cache' ? 'CACHE' : 'LIVE'} title={source === 'cache' ? t('The published cache of SEC companyfacts (data/fundamentals)') : t('Live from SEC companyfacts through the proxy')} data="source" />
        )}
        {when && <Chip name={source === 'live' ? t('Fetched') : t('Cache')} value={when} data="updated" />}
        {/* scores and valuation live in Stocks (owner 2026-12-03): its ticker page in a new tab or in a window */}
        <StocksLink ticker={company.ticker} />
        {onCompare && <Chip name="⇄" value={t('Compare')} title={t('Compare with up to three other companies')} onClick={onCompare} data="compare" />}
      </div>
      {industry && <IndustryNote industry={industry} />}
    </section>
  );
};
