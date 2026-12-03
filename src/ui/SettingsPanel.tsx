/// <reference lib="esnext" />
// The body of the Settings panel: display, data source and the proxies (UI review U2, U3: moved unchanged out of the
// toolbar popover into a SlidePanel). Its theme classes come as props (accounts playbook, section 4), the folding
// sections come with P4-7
import * as React from 'react';
import { t } from '../app/i18n';
import type { DataSource, Mode, View } from '../app/prefs';
import { DEFAULT_DATA_PROXY, DEFAULT_WWW_PROXY } from '../app/sec-client';
import { Pill, type PillOption } from './Pill';
import { BRAND } from './brand';
import { LangButton } from './IconButtons';
import { PalettePicker } from './PalettePicker';
import { ProxyHelp } from './ProxyHelp';
import { sourceHint } from './words';

export type SettingsBodyProps = {
  /** class strings of the theme in use */
  mt: string;
  t1: string;
  t2: string;
  inp: string;
  bdr: string;
  hR: string;
  dark: boolean;
  /** the theme button of the toolbar (ui/IconButtons.tsx), the same component here */
  themeButton: React.ReactNode;
  view: View;
  setView: (view: View) => void;
  mode: Mode;
  setMode: (mode: Mode) => void;
  /** Y, Q and I, the same options as the toolbar (I switched off without 6-K reports) */
  modeOptions: PillOption[];
  dataSource: DataSource;
  setDataSource: (source: DataSource) => void;
  showCurrencyPreference: boolean;
  preferUsd: boolean;
  setPreferUsd: (on: boolean) => void;
  scale: number;
  scaleSlider: number;
  setScaleSlider: (value: number) => void;
  proxyStatusCls: (ok: boolean) => string;
  proxyStatusLabel: (ok: boolean) => string;
  wwwOk: boolean;
  dataOk: boolean;
  wwwProxyUrl: string;
  setWwwProxyUrl: (url: string) => void;
  dataProxyUrl: string;
  setDataProxyUrl: (url: string) => void;
  wwwBase: string | null;
  dataBase: string | null;
  company: { ticker?: string; title?: string; cik?: string } | null;
  /** a local host can run the proxies: only there the command shows */
  local: boolean;
  onProxyRetry: () => void;
  onClearCache: () => void;
};

export function SettingsBody(p: SettingsBodyProps) {
  const { mt, t1, t2, inp, bdr, hR, dark, themeButton, view, setView, mode, setMode, modeOptions,
    dataSource, setDataSource, showCurrencyPreference, preferUsd, setPreferUsd, scale, scaleSlider, setScaleSlider, proxyStatusCls,
    proxyStatusLabel, wwwOk, dataOk, wwwProxyUrl, setWwwProxyUrl, dataProxyUrl, setDataProxyUrl, wwwBase, dataBase, company, local,
    onProxyRetry, onClearCache } = p;
  return (
    // two columns from lg up, so the rows keep the width they were made for (the old popover was 22rem)
    <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide ${mt}`}>
          {t('Display')}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('Theme')}</span>
          {themeButton}
        </div>
        <div className="space-y-1.5">
          <span className={`text-xs ${t2}`}>{t('Color palette')}</span>
          <PalettePicker />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('Language')}</span>
          <LangButton />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('View')}</span>
          <Pill
            value={view}
            options={[
              { k: 'C', l: '◔' },
              { k: 'T', l: '⊞' },
            ]}
            onChange={(k) => setView(k as View)}
            dark={dark}
            title={t('Charts / table')}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('Period')}</span>
          <Pill
            value={mode}
            options={modeOptions}
            onChange={(k) => setMode(k as Mode)}
            dark={dark}
            title={t('Annual / quarterly / interim reports')}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`} title={sourceHint(dataSource)}>
            {t('Data source')}
          </span>
          <Pill
            value={dataSource}
            options={[
              { k: 'cache', l: 'CACHE' },
              { k: 'live', l: 'LIVE' },
            ]}
            onChange={(k) => setDataSource(k as DataSource)}
            dark={dark}
            title={t('CACHE (static) / LIVE (proxy)')}
          />
        </div>
        <div className={`text-[10px] ${mt}`}>{sourceHint(dataSource)}</div>
        {showCurrencyPreference && (
          <>
            <label
              className="flex items-center justify-between gap-3 cursor-pointer"
              title={t('Use SEC-provided USD for each metric when available; otherwise use the issuer currency. No FX conversion.')}
            >
              <span className={`text-xs ${t2}`}>{t('Prefer USD currency')}</span>
              <input
                type="checkbox"
                checked={preferUsd}
                onChange={(event) => setPreferUsd(event.target.checked)}
                className={`h-4 w-4 ${BRAND.check} cursor-pointer`}
              />
            </label>
            <div className={`text-[10px] ${mt}`}>
              {t('Use SEC-provided USD for each metric when available; otherwise use the issuer currency. No FX conversion.')}
            </div>
          </>
        )}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs ${t2}`}>{t('Text scale')}</span>
            <span className={`text-xs font-mono ${mt}`}>{Math.round(scale * 100)}%</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] ${mt}`}>A</span>
            <input
              type="range"
              min={0}
              max={100}
              value={scaleSlider}
              onChange={(e) => setScaleSlider(Number(e.target.value))}
              className="scale-slider w-full"
              title={`${t('Text scale')}: ${Math.round(scale * 100)}%`}
            />
            <span className={`text-xs font-bold ${mt}`}>A</span>
          </div>
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('Data & proxy')}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className={`text-xs ${t2}`} htmlFor="proxy-www-url">
              www
            </label>
            <span className={`text-xs font-mono ${proxyStatusCls(wwwOk)}`}>
              {proxyStatusLabel(wwwOk)}
            </span>
          </div>
          <input
            id="proxy-www-url"
            type="text"
            value={wwwProxyUrl}
            onChange={(e) => setWwwProxyUrl(e.target.value.trim())}
            spellCheck={false}
            title={t('www proxy base URL')}
            placeholder={DEFAULT_WWW_PROXY}
            className={`w-full ${inp} border rounded-lg px-2 py-1.5 font-mono text-[11px] focus:outline-none ${BRAND.focusBorder}`}
          />
          <div className="flex items-center justify-between gap-2">
            <label className={`text-xs ${t2}`} htmlFor="proxy-data-url">
              data
            </label>
            <span className={`text-xs font-mono ${proxyStatusCls(dataOk)}`}>
              {proxyStatusLabel(dataOk)}
            </span>
          </div>
          <input
            id="proxy-data-url"
            type="text"
            value={dataProxyUrl}
            onChange={(e) => setDataProxyUrl(e.target.value.trim())}
            spellCheck={false}
            title={t('data proxy base URL')}
            placeholder={DEFAULT_DATA_PROXY}
            className={`w-full ${inp} border rounded-lg px-2 py-1.5 font-mono text-[11px] focus:outline-none ${BRAND.focusBorder}`}
          />
          <div className={`text-[10px] space-y-0.5 font-mono ${mt}`}>
            <div>
              {t('probed www: {base}', { base: wwwBase || '-' })}
            </div>
            <div>
              {t('probed data: {base}', { base: dataBase || '-' })}
            </div>
            {company && (
              <div className="pt-1 break-all">
                {company.ticker} · {company.title} · CIK {company.cik}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setWwwProxyUrl(DEFAULT_WWW_PROXY);
              setDataProxyUrl(DEFAULT_DATA_PROXY);
            }}
            className={`w-full text-[11px] font-semibold py-1.5 rounded-lg border ${bdr} ${hR} ${t1}`}
            title={t('Reset proxy URLs to defaults')}
          >
            ↺ {t('Reset proxy URLs to defaults')}
          </button>
          <button
            type="button"
            onClick={onProxyRetry}
            className={`w-full text-[11px] font-semibold py-1.5 rounded-lg border ${bdr} ${hR} ${t1}`}
            title={t('↻ Retry')}
          >
            {t('↻ Retry')}
          </button>
        </div>
        {local && (
          <div className={mt}>
            <ProxyHelp codeClass={BRAND.mono} />
          </div>
        )}
        <button
          type="button"
          onClick={onClearCache}
          className={`w-full text-xs font-semibold py-2 rounded-lg border ${bdr} ${hR} ${t1}`}
          title={t('Clear cached company')}
        >
          🗑️ {t('Clear cached company')}
        </button>
      </div>
    </div>
  );
}
