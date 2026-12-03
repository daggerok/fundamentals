/// <reference lib="esnext" />
// The body of the Settings panel: display, data source and the proxies (UI review U2, U3: moved unchanged out of the
// toolbar popover into a SlidePanel). Its words and colours come as props until the i18n and theme PRs of P4 (accounts
// playbook, section 4), the folding sections come with P4-7
import * as React from 'react';
import type { AccentPalette, Language } from '../main';
import type { DataSource, Mode, View } from '../app/prefs';
import { DEFAULT_DATA_PROXY, DEFAULT_WWW_PROXY } from '../app/sec-client';
import { Pill, type PillOption } from './Pill';
import { ProxyHelp } from './ProxyHelp';

export type SettingsBodyProps = {
  t: (key: string, lang: Language) => string;
  lang: Language;
  setLang: (lang: Language) => void;
  /** class strings of the theme in use */
  mt: string;
  t1: string;
  t2: string;
  inp: string;
  bdr: string;
  hR: string;
  a: AccentPalette;
  dark: boolean;
  setDark: (dark: boolean) => void;
  colorTheme: string;
  setColorTheme: (id: string) => void;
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
  const { t, lang, setLang, mt, t1, t2, inp, bdr, hR, a, dark, setDark, colorTheme, setColorTheme, view, setView, mode, setMode, modeOptions,
    dataSource, setDataSource, showCurrencyPreference, preferUsd, setPreferUsd, scale, scaleSlider, setScaleSlider, proxyStatusCls,
    proxyStatusLabel, wwwOk, dataOk, wwwProxyUrl, setWwwProxyUrl, dataProxyUrl, setDataProxyUrl, wwwBase, dataBase, company, local,
    onProxyRetry, onClearCache } = p;
  return (
    // two columns from lg up, so the rows keep the width they were made for (the old popover was 22rem)
    <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide ${mt}`}>
          {t('settings.display', lang)}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('settings.theme', lang)}</span>
          <Pill
            value={dark ? 'dark' : 'light'}
            options={[
              { k: 'light', l: '☀️' },
              { k: 'dark', l: '🌙' },
            ]}
            onChange={(k) => setDark(k === 'dark')}
            dark={dark}
            accent={a}
            title={t('tip.theme', lang)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`} title={t('settings.colorTheme.hint', lang)}>
            {t('settings.colorTheme', lang)}
          </span>
          <Pill
            value={colorTheme}
            options={[
              { k: 'fundamentals', l: '📗' },
              { k: 'options-desk', l: '📘' },
            ]}
            onChange={setColorTheme}
            dark={dark}
            accent={a}
            title={t('settings.colorTheme.hint', lang)}
          />
        </div>
        <div className={`text-[10px] ${mt}`}>
          {t(`colorTheme.${colorTheme}`, lang)} — {t('settings.colorTheme.hint', lang)}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('settings.lang', lang)}</span>
          <Pill
            value={lang}
            options={[
              { k: 'en', l: '🇺🇸' },
              { k: 'ru', l: '🇷🇺' },
            ]}
            onChange={(k) => setLang(k as Language)}
            dark={dark}
            accent={a}
            title={t('tip.lang', lang)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('settings.view', lang)}</span>
          <Pill
            value={view}
            options={[
              { k: 'C', l: '◔' },
              { k: 'T', l: '⊞' },
            ]}
            onChange={(k) => setView(k as View)}
            dark={dark}
            accent={a}
            title={t('tip.view', lang)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`}>{t('settings.mode', lang)}</span>
          <Pill
            value={mode}
            options={modeOptions}
            onChange={(k) => setMode(k as Mode)}
            dark={dark}
            accent={a}
            title={t('tip.mode', lang)}
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs ${t2}`} title={t(`source.${dataSource}.hint`, lang)}>
            {t('settings.source', lang)}
          </span>
          <Pill
            value={dataSource}
            options={[
              { k: 'cache', l: 'CACHE' },
              { k: 'live', l: 'LIVE' },
            ]}
            onChange={(k) => setDataSource(k as DataSource)}
            dark={dark}
            accent={a}
            title={t('tip.source', lang)}
          />
        </div>
        <div className={`text-[10px] ${mt}`}>{t(`source.${dataSource}.hint`, lang)}</div>
        {showCurrencyPreference && (
          <>
            <label
              className="flex items-center justify-between gap-3 cursor-pointer"
              title={t('settings.preferUsd.hint', lang)}
            >
              <span className={`text-xs ${t2}`}>{t('settings.preferUsd', lang)}</span>
              <input
                type="checkbox"
                checked={preferUsd}
                onChange={(event) => setPreferUsd(event.target.checked)}
                className={`h-4 w-4 ${a.accentInput} cursor-pointer`}
              />
            </label>
            <div className={`text-[10px] ${mt}`}>
              {t('settings.preferUsd.hint', lang)}
            </div>
          </>
        )}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs ${t2}`}>{t('settings.scale', lang)}</span>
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
              title={`${t('settings.scale', lang)}: ${Math.round(scale * 100)}%`}
            />
            <span className={`text-xs font-bold ${mt}`}>A</span>
          </div>
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <div className={`text-[10px] font-bold uppercase tracking-wide pt-1 ${mt}`}>
          {t('settings.data', lang)}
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
            title={t('settings.proxyWwwUrl', lang)}
            placeholder={DEFAULT_WWW_PROXY}
            className={`w-full ${inp} border rounded-lg px-2 py-1.5 font-mono text-[11px] focus:outline-none ${a.focusBorder}`}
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
            title={t('settings.proxyDataUrl', lang)}
            placeholder={DEFAULT_DATA_PROXY}
            className={`w-full ${inp} border rounded-lg px-2 py-1.5 font-mono text-[11px] focus:outline-none ${a.focusBorder}`}
          />
          <div className={`text-[10px] space-y-0.5 font-mono ${mt}`}>
            <div>
              probed www: {wwwBase || '—'}
            </div>
            <div>
              probed data: {dataBase || '—'}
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
            title={t('settings.proxyReset', lang)}
          >
            ↺ {t('settings.proxyReset', lang)}
          </button>
          <button
            type="button"
            onClick={onProxyRetry}
            className={`w-full text-[11px] font-semibold py-1.5 rounded-lg border ${bdr} ${hR} ${t1}`}
            title={t('proxy.retry', lang)}
          >
            {t('proxy.retry', lang)}
          </button>
        </div>
        {local && (
          <div className={mt}>
            <ProxyHelp label={t('proxy.actual', lang)} codeClass={dark ? a.monoBlockDark : a.monoBlockLight} />
          </div>
        )}
        <button
          type="button"
          onClick={onClearCache}
          className={`w-full text-xs font-semibold py-2 rounded-lg border ${bdr} ${hR} ${t1}`}
          title={t('settings.clearCache', lang)}
        >
          🗑️ {t('settings.clearCache', lang)}
        </button>
      </div>
    </div>
  );
}
