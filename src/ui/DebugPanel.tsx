/// <reference lib="esnext" />
// The body of the Debug panel: status, reporting, the data connection and the recent activity (UI review U2, U3: moved
// unchanged out of the toolbar popover into a SlidePanel). Its theme classes come as props (accounts playbook, section 4);
// the log lines stay as written (pattern i18n-en-ru: logs are never translated)
import * as React from 'react';
import { t } from '../app/i18n';
import { watchScrollFade } from '../app/scroll-fade';
import { BRAND } from './brand';
import type { LoadFailure } from '../app/load-error';
import { DEFAULT_DATA_PROXY, DEFAULT_WWW_PROXY } from '../app/sec-client';
import type { ReportingInfo } from '../data-utils';

export type DebugBodyProps = {
  /** class strings of the theme in use */
  mt: string;
  t1: string;
  t2: string;
  bdr: string;
  error: LoadFailure | null;
  loading: boolean;
  tkL: boolean;
  debugStatus: string;
  company: { ticker?: string; title?: string; cik?: string } | null;
  ticker: string;
  dataSource: 'cache' | 'live';
  mode: string;
  pd: { primaryCurrency?: string | null } | null;
  preferUsd: boolean;
  reporting: ReportingInfo | null;
  proxyStatusCls: (ok: boolean) => string;
  proxyStatusLabel: (ok: boolean) => string;
  wwwOk: boolean;
  dataOk: boolean;
  wwwBase: string | null;
  dataBase: string | null;
  wwwProxyUrl: string;
  dataProxyUrl: string;
  logs: string[];
};

export function DebugBody(p: DebugBodyProps) {
  const { mt, t1, t2, bdr, error, loading, tkL, debugStatus, company, ticker, dataSource, mode, pd, preferUsd,
    reporting, proxyStatusCls, proxyStatusLabel, wwwOk, dataOk, wwwBase, dataBase, wwwProxyUrl, dataProxyUrl, logs } = p;
  return (
    // two columns from lg up, so the rows keep the width they were made for (the old popover was 22rem)
    <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide ${mt}`}>
          {t('Overview')}
        </div>
        <div className={`rounded-lg border ${bdr} divide-y divide-slate-200 dark:divide-slate-700/60`}>
          <div className="flex items-start justify-between gap-3 px-3 py-2">
            <span className={`text-xs ${mt}`}>{t('Status')}</span>
            <span className={`text-xs font-mono text-right break-words ${error ? 'text-red-500' : loading || tkL ? 'text-amber-500' : BRAND.ok}`}>
              {debugStatus}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3 px-3 py-2">
            <span className={`text-xs ${mt}`}>{t('Company')}</span>
            <span className={`text-xs font-mono text-right ${t1}`}>
              {company?.ticker || (ticker || '').trim().toUpperCase() || '—'}
              {company?.cik ? ` · CIK ${company.cik}` : ''}
            </span>
          </div>
          {company?.title && (
            <div className={`px-3 py-2 text-xs break-words ${t2}`}>{company.title}</div>
          )}
          <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-700/60">
            <div className="px-3 py-2">
              <div className={`text-[10px] ${mt}`}>{t('Source')}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>
                {dataSource === 'cache' ? 'CACHE' : 'LIVE'}
              </div>
            </div>
            <div className="px-3 py-2">
              <div className={`text-[10px] ${mt}`}>{t('Period')}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>{mode}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-700/60">
            <div className="px-3 py-2">
              <div className={`text-[10px] ${mt}`}>{t('Primary currency')}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>
                {pd?.primaryCurrency || '—'}
              </div>
            </div>
            <div className="px-3 py-2">
              <div className={`text-[10px] ${mt}`}>{t('Prefer USD')}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>
                {preferUsd ? t('On') : t('Off')}
              </div>
            </div>
          </div>
        </div>

        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('Reporting')}
        </div>
        <div className={`rounded-lg border ${bdr} divide-y divide-slate-200 dark:divide-slate-700/60`}>
          {[
            {
              label: t('Used taxonomies'),
              value: reporting?.usedTaxonomies.join(', '),
            },
            {
              label: t('Used reports'),
              value: reporting?.usedForms.join(', '),
            },
            {
              label: t('Used currencies'),
              value: reporting?.usedCurrencies.join(', '),
            },
            {
              label: t('Available taxonomies'),
              value: reporting?.availableTaxonomies.join(', '),
            },
            {
              label: t('Available reports'),
              value: reporting?.availableForms.join(', '),
            },
            {
              label: t('Available currencies'),
              value: reporting?.availableCurrencies.join(', '),
            },
          ].map((row) => (
            <div key={row.label} className="flex items-start justify-between gap-3 px-3 py-2">
              <span className={`text-xs ${mt}`}>{row.label}</span>
              <span className={`text-xs font-mono text-right break-words ${t1}`}>
                {row.value || '—'}
              </span>
            </div>
          ))}
        </div>
        <div className={`text-[10px] ${mt}`}>{t('Available currencies are response-wide; currency preference is applied separately to each recognized metric.')}</div>
        {reporting?.usedTaxonomies.includes('ifrs-full') &&
          !reporting.availableTaxonomies.includes('us-gaap') &&
          reporting.usedForms.includes('20-F') && (
            <div className={`rounded-lg px-3 py-2 text-xs bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300`}>
              {t('IFRS (ifrs-full) · 20-F · not US-GAAP/10-K')}
            </div>
          )}
      </div>
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('Data connection')}
        </div>
        <div className={`rounded-lg border ${bdr} divide-y divide-slate-200 dark:divide-slate-700/60`}>
          {dataSource === 'live' ? (
            <>
              <div className="px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs ${mt}`}>www.sec.gov</span>
                  <span className={`text-xs font-mono ${proxyStatusCls(wwwOk)}`}>
                    {proxyStatusLabel(wwwOk)}
                  </span>
                </div>
                <div className={`mt-1 text-[10px] font-mono break-all ${t2}`}>
                  {wwwBase || wwwProxyUrl || DEFAULT_WWW_PROXY}
                </div>
              </div>
              <div className="px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs ${mt}`}>data.sec.gov</span>
                  <span className={`text-xs font-mono ${proxyStatusCls(dataOk)}`}>
                    {proxyStatusLabel(dataOk)}
                  </span>
                </div>
                <div className={`mt-1 text-[10px] font-mono break-all ${t2}`}>
                  {dataBase || dataProxyUrl || DEFAULT_DATA_PROXY}
                </div>
              </div>
            </>
          ) : (
            <div className="px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs ${mt}`}>{t('Static cache')}</span>
                <span className={`text-xs font-mono ${dataOk ? BRAND.ok : mt}`}>
                  {dataOk ? t('● loaded') : t('● waiting')}
                </span>
              </div>
              <div className={`mt-1 text-[10px] font-mono break-all ${t2}`}>
                ./data/fundamentals/{company?.ticker || '{TICKER}'}.json
              </div>
            </div>
          )}
        </div>

        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('Recent activity')}
        </div>
        <div className={`rounded-lg border ${bdr}`}>
        <div ref={watchScrollFade} className="max-h-40 overflow-y-auto p-2">
          {logs.length ? (
            <div className="space-y-1">
              {logs.slice(-10).map((entry, index) => (
                <div key={`${index}-${entry}`} className={`text-[10px] font-mono whitespace-pre-wrap break-words ${entry.startsWith('❌') ? 'text-red-500' : entry.startsWith('✅') ? BRAND.ok : t2}`}>
                  {entry}
                </div>
              ))}
            </div>
          ) : (
            <div className={`text-xs ${mt}`}>{t('No activity yet')}</div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
