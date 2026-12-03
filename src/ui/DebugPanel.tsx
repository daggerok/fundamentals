/// <reference lib="esnext" />
// The body of the Debug panel: status, reporting, the data connection and the recent activity (UI review U2, U3: moved
// unchanged out of the toolbar popover into a SlidePanel). Its words and colours come as props until the i18n and theme
// PRs of P4 (accounts playbook, section 4)
import * as React from 'react';
import type { AccentPalette, Language } from '../main';
import type { LoadFailure } from '../app/load-error';
import { DEFAULT_DATA_PROXY, DEFAULT_WWW_PROXY } from '../app/sec-client';
import type { ReportingInfo } from '../data-utils';

export type DebugBodyProps = {
  t: (key: string, lang: Language) => string;
  lang: Language;
  /** class strings of the theme in use */
  mt: string;
  t1: string;
  t2: string;
  bdr: string;
  scCls: string;
  a: AccentPalette;
  dark: boolean;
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
  const { t, lang, mt, t1, t2, bdr, scCls, a, dark, error, loading, tkL, debugStatus, company, ticker, dataSource, mode, pd, preferUsd,
    reporting, proxyStatusCls, proxyStatusLabel, wwwOk, dataOk, wwwBase, dataBase, wwwProxyUrl, dataProxyUrl, logs } = p;
  return (
    // two columns from lg up, so the rows keep the width they were made for (the old popover was 22rem)
    <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide ${mt}`}>
          {t('debug.overview', lang)}
        </div>
        <div className={`rounded-lg border ${bdr} divide-y divide-slate-200 dark:divide-slate-700/60`}>
          <div className="flex items-start justify-between gap-3 px-3 py-2">
            <span className={`text-xs ${mt}`}>{t('debug.status', lang)}</span>
            <span className={`text-xs font-mono text-right break-words ${error ? 'text-red-500' : loading || tkL ? 'text-amber-500' : a.statusOk}`}>
              {debugStatus}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3 px-3 py-2">
            <span className={`text-xs ${mt}`}>{t('debug.company', lang)}</span>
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
              <div className={`text-[10px] ${mt}`}>{t('debug.source', lang)}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>
                {dataSource === 'cache' ? 'CACHE' : 'LIVE'}
              </div>
            </div>
            <div className="px-3 py-2">
              <div className={`text-[10px] ${mt}`}>{t('debug.period', lang)}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>{mode}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-700/60">
            <div className="px-3 py-2">
              <div className={`text-[10px] ${mt}`}>{t('debug.primaryCurrency', lang)}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>
                {pd?.primaryCurrency || '—'}
              </div>
            </div>
            <div className="px-3 py-2">
              <div className={`text-[10px] ${mt}`}>{t('debug.preferUsd', lang)}</div>
              <div className={`text-xs font-mono font-semibold ${t1}`}>
                {preferUsd ? t('on', lang) : t('off', lang)}
              </div>
            </div>
          </div>
        </div>

        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('debug.reporting', lang)}
        </div>
        <div className={`rounded-lg border ${bdr} divide-y divide-slate-200 dark:divide-slate-700/60`}>
          {[
            {
              label: `${t('debug.used', lang)} ${t('debug.taxonomies', lang)}`,
              value: reporting?.usedTaxonomies.join(', '),
            },
            {
              label: `${t('debug.used', lang)} ${t('debug.reports', lang)}`,
              value: reporting?.usedForms.join(', '),
            },
            {
              label: `${t('debug.used', lang)} ${t('debug.currencies', lang)}`,
              value: reporting?.usedCurrencies.join(', '),
            },
            {
              label: `${t('debug.available', lang)} ${t('debug.taxonomies', lang)}`,
              value: reporting?.availableTaxonomies.join(', '),
            },
            {
              label: `${t('debug.available', lang)} ${t('debug.reports', lang)}`,
              value: reporting?.availableForms.join(', '),
            },
            {
              label: `${t('debug.available', lang)} ${t('debug.currencies', lang)}`,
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
        <div className={`text-[10px] ${mt}`}>{t('debug.currencyScope', lang)}</div>
        {reporting?.usedTaxonomies.includes('ifrs-full') &&
          !reporting.availableTaxonomies.includes('us-gaap') &&
          reporting.usedForms.includes('20-F') && (
            <div className={`rounded-lg px-3 py-2 text-xs ${dark ? 'bg-amber-500/10 text-amber-300' : 'bg-amber-50 text-amber-800'}`}>
              IFRS (ifrs-full) · 20-F · not US-GAAP/10-K
            </div>
          )}
      </div>
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('debug.connection', lang)}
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
                <span className={`text-xs ${mt}`}>Static cache</span>
                <span className={`text-xs font-mono ${dataOk ? a.statusOk : mt}`}>
                  {dataOk ? '● loaded' : '● waiting'}
                </span>
              </div>
              <div className={`mt-1 text-[10px] font-mono break-all ${t2}`}>
                ./data/fundamentals/{company?.ticker || '{TICKER}'}.json
              </div>
            </div>
          )}
        </div>

        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('debug.activity', lang)}
        </div>
        <div className={`rounded-lg border ${bdr} p-2 max-h-40 overflow-y-auto ${scCls}`}>
          {logs.length ? (
            <div className="space-y-1">
              {logs.slice(-10).map((entry, index) => (
                <div key={`${index}-${entry}`} className={`text-[10px] font-mono whitespace-pre-wrap break-words ${entry.startsWith('❌') ? 'text-red-500' : entry.startsWith('✅') ? a.statusOk : t2}`}>
                  {entry}
                </div>
              ))}
            </div>
          ) : (
            <div className={`text-xs ${mt}`}>{t('debug.none', lang)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
