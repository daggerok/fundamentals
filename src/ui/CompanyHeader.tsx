/// <reference lib="esnext" />
// The company header above the sections (UI review U4, financial review F16 and F18): which company, ticker, CIK, fiscal
// year end, currency, where the numbers come from (the newest SEC filing, tooltip: cache or live and the fetch time) and when they were fetched, and a link to the
// company's filings on EDGAR, and its scores and valuation in the Stocks app (ui/StocksLink.tsx). One line in a bar of the
// navbar's look and height (ui/bar.ts, owner 2026-12-03 "one-liner"), wrapping only when the screen is too narrow; the h2
// is the page's company title. The industry (F17) as a chip, which says in its tooltip which statements a bank, an
// insurer, a REIT or a utility gets (ui/IndustryChip.tsx)
import * as React from 'react';
import { dataStamp } from '../app/data-stamp';
import { t } from '../app/i18n';
import type { IndustryKind } from '../app/industry';
import type { Company } from '../app/sec-client';
import { ActionChip } from './ActionChip';
import { Chip } from './Chip';
import { CompareIcon } from './icons';
import { BAR } from './bar';
import { IndustryChip } from './IndustryChip';
import { monthDay, readDateTime, readTime, stamp } from './format';
import { StocksLink } from './StocksLink';
import type { Scorecard, StarScore } from '../app/scorecard';
import { Stars } from './Stars';
import { VerdictChip } from './VerdictChip';

export const CompanyHeader = ({
  company,
  industry,
  fiscalYearEnd,
  newestFiling,
  currency,
  filingsUrl,
  lang,
  onCompare,
  scorecard,
  stars,
  verdictOpen = false,
  onVerdict,
}: {
  company: Company;
  /** the industry whose statements are shown (app/industry.ts); none in Compare */
  industry?: IndustryKind;
  /** the newest fiscal year end, YYYY-MM-DD (app/provenance.ts fiscalYearEnd) */
  fiscalYearEnd: string | null;
  /** the newest filing of the facts, the date of the data (app/provenance.ts newestFiling) */
  newestFiling?: { filed: string; form: string; end?: string } | null;
  currency: string | null;
  /** the company's filing index on EDGAR */
  filingsUrl: string;
  /** the language of the month name */
  lang: 'en' | 'ru';
  /** opens Compare mode with this company (U24) */
  onCompare?: () => void;
  /** the company verdict (app/scorecard.ts): a chip after the ticker that opens the verdict panel; none in Compare */
  scorecard?: Scorecard | null;
  /** the stars of every chart on the page, next to the verdict word (owner 2026-12-04: "for all sections in total") */
  stars?: StarScore | null;
  verdictOpen?: boolean;
  onVerdict?: () => void;
}) => {
  const source = company.source;
  // As of = when we fetched the facts from SEC, in the visitor's time like accounts; the tooltip adds the exact UTC time
  // and the newest filing, the date of the data itself
  const asOf = readTime(company.updated, lang);
  const asOfTip = company.updated ? t('Fetched from SEC: {at}', { at: stamp(company.updated) }) : '';
  // the Data chip says the newest report the numbers come from; the As of stamp above says when we fetched them, so the
  // two never repeat each other (owner 2026-12-05)
  const ds = source ? dataStamp(newestFiling, source, company.updated) : null;
  const dataTip = ds
    ? [
        ds.source === 'cache' ? t('The published cache of SEC companyfacts (data/fundamentals)') : t('Live from SEC companyfacts through the proxy'),
        ds.fetchedAt ? t('Fetched: {at}', { at: readDateTime(ds.fetchedAt, lang) }) : '',
        ds.filing
          ? ds.filing.end
            ? t('Newest filing: {form} filed {date}, period ended {end}', { form: ds.filing.form, date: ds.filing.filed, end: ds.filing.end })
            : t('Newest filing: {form} filed {date}', { form: ds.filing.form, date: ds.filing.filed })
          : '',
      ].filter(Boolean).join('\n')
    : '';
  return (
    <section className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 2xl:flex-nowrap ${BAR}`} aria-labelledby="company-title" data-company-header>
      {/* the title and the ticker share a baseline; that pair and the verdict chip are centred on the bar's line (owner
          2026-12-04: "spacing not fixed": a baseline shared with the taller chip lifted the title 4.5 px off the middle) */}
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 2xl:shrink-0 2xl:flex-nowrap">
        <span className="flex min-w-0 items-baseline gap-2">
          <h2 id="company-title" className="min-w-0 text-lg font-bold leading-tight break-words">
            {company.title}
          </h2>
          <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">{company.ticker}</span>
        </span>
        {scorecard && onVerdict && <VerdictChip sc={scorecard} open={verdictOpen} onToggle={onVerdict} />}
        {scorecard && onVerdict && <Stars score={stars ?? null} what={company.title} data="company" />}
      </span>
      {/* from 2xl up the row never wraps: a long industry name ends with … first (Chip clip) */}
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 2xl:flex-nowrap">
        {/* CIK opens the filings on EDGAR: one line from 2xl up (the Data chip with its date is wide, owner 2026-12-05); wraps below */}
        <Chip name="CIK" value={company.cik} href={filingsUrl} title={t('The company filings on SEC EDGAR')} data="cik" />
        {fiscalYearEnd && (
          <Chip name={t('FY end')} value={monthDay(fiscalYearEnd, lang)} title={`${t('Fiscal year end; the newest one in the data:')} ${fiscalYearEnd}`} data="fye" />
        )}
        {currency && <Chip name={t('Currency')} value={currency} data="currency" />}
        {industry && <IndustryChip industry={industry} description={company.sicDescription} />}
        {ds && (
          <Chip name={t('Data')} value={ds.value || (ds.source === 'cache' ? 'CACHE' : 'LIVE')} title={dataTip} data="source" dataSource={ds.source} />
        )}
        {/* scores and valuation live in Stocks (owner 2026-12-03): its ticker page in a new tab or in a window */}
        {/* a thin line between the facts and the actions (Stocks, Compare) */}
        <span aria-hidden className="mx-0.5 h-4 w-px self-center bg-slate-300 dark:bg-slate-700" data-header-split />
        <StocksLink ticker={company.ticker} />
        {onCompare && <ActionChip icon={<CompareIcon size="size-[14px]" />} text={t('Compare')} title={t('Compare with up to three other companies')} onClick={onCompare} data="compare" />}
      </div>
      {/* at the right end like accounts' As of (pattern candidate as-of stamp); on a phone a line of its own, centred */}
      {asOf && (
        <span className="ml-auto whitespace-nowrap text-xs leading-none text-slate-500 max-sm:basis-full max-sm:text-center dark:text-slate-400" title={asOfTip || undefined} data-as-of>
          {t('As of {at}', { at: asOf })}
        </span>
      )}
    </section>
  );
};
