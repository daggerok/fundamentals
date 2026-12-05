/// <reference lib="esnext" />
// The body of the Settings panel in folding sections (UI review U27, accounts ui/SettingsPanel.tsx): User preferences
// (theme and language, palette, text size) and Data (the source, Prefer USD, the proxies). Each section folds by its
// header and the fold is remembered in this browser (app/sections.ts). The resets live in the panel's head
// (ui/SettingsResets.tsx); the period and the view are the navbar's own
// adapted from accounts src/viewer/ui/SettingsPanel.tsx, pattern settings sections (no Get started, logins, Export or
// Import here)
import * as React from 'react';
import { useState } from 'react';
import { t } from '../app/i18n';
import type { DataSource } from '../app/prefs';
import { DEFAULT_DATA_PROXY, DEFAULT_WWW_PROXY } from '../app/sec-client';
import { readSections, saveSection, sectionOpen } from '../app/sections';
import type { ThemeMode } from '../shared/theme';
import { BRAND } from './brand';
import { Check } from './Check';
import { ColourBySetting, ScrollbarsSetting, ThemeLanguageSetting, TextSizeSetting } from './LookSettings';
import { PalettePicker } from './PalettePicker';
import { ProxyHelp } from './ProxyHelp';
import { Section } from './Section';
import { SettingRow } from './SettingRow';
import { Toggle } from './Toggle';
import { sourceHint } from './words';

const storage = (): Storage | undefined => {
  try { return globalThis.localStorage; } catch { return undefined; }
};

export type SettingsBodyProps = {
  /** class strings of the theme in use */
  mt: string;
  t1: string;
  t2: string;
  inp: string;
  bdr: string;
  hR: string;
  /** App's useTheme, the one owner of the theme: the navbar's theme button is drawn here too */
  theme: { mode: ThemeMode; systemDark: boolean; cycle: () => void };
  dataSource: DataSource;
  setDataSource: (source: DataSource) => void;
  showCurrencyPreference: boolean;
  preferUsd: boolean;
  setPreferUsd: (on: boolean) => void;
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
};

export function SettingsBody(p: SettingsBodyProps) {
  const { mt, t1, t2, inp, bdr, hR, theme, dataSource, setDataSource, showCurrencyPreference, preferUsd, setPreferUsd,
    proxyStatusCls, proxyStatusLabel, wwwOk, dataOk, wwwProxyUrl, setWwwProxyUrl, dataProxyUrl, setDataProxyUrl, wwwBase,
    dataBase, company, local, onProxyRetry } = p;
  // folded or not is the reader's choice, kept in this browser; both start open
  const [choices, setChoices] = useState(() => readSections(storage()));
  const [prefsOpen, setPrefsOpen] = useState(() => sectionOpen(choices, 'preferences', true));
  const [dataOpen, setDataOpen] = useState(() => sectionOpen(choices, 'data', true));
  const fold = (id: string, open: boolean, set: (v: boolean) => void) => { set(open); setChoices(saveSection(storage(), id, open)); };
  const button = `text-[11px] font-semibold px-3 py-1.5 rounded-lg border ${bdr} ${hR} ${t1}`;

  return (
    <div className="flex flex-col gap-6 text-sm">
      <Section id="preferences" title={`🎛️ ${t('User preferences')}`} open={prefsOpen} onToggle={() => fold('preferences', !prefsOpen, setPrefsOpen)}>
        <div className="flex flex-col gap-4">
          <ThemeLanguageSetting theme={theme} />
          <PalettePicker />
          <ColourBySetting />
          <ScrollbarsSetting />
          <TextSizeSetting />
        </div>
      </Section>
      <Section id="data" title={`🗄️ ${t('Data')}`} note={dataSource === 'live' ? 'LIVE' : 'CACHE'} open={dataOpen} onToggle={() => fold('data', !dataOpen, setDataOpen)}>
        <div className="flex flex-col gap-4">
          <SettingRow control={
            <Toggle
              value={dataSource}
              a={{ value: 'cache', text: 'CACHE', title: t('Use the published cache') }}
              b={{ value: 'live', text: 'LIVE', title: t('Ask SEC live through the proxy') }}
              label={t('CACHE (static) / LIVE (proxy)')}
              onChange={setDataSource}
            />
          }><span className="[overflow-wrap:anywhere]">{sourceHint(dataSource)}</span></SettingRow>
          {showCurrencyPreference && (
            <SettingRow control={<Check checked={preferUsd} label={t('Prefer USD currency')} onChange={() => setPreferUsd(!preferUsd)} />}>
              <span className="font-medium">{t('Prefer USD currency')}</span>
              <span className={`block text-[11px] ${mt}`}>{t('Use SEC-provided USD for each metric when available; otherwise use the issuer currency. No FX conversion.')}</span>
            </SettingRow>
          )}
          {/* the proxies of LIVE mode: two columns from lg up, so the fields keep a readable width */}
          <div className="grid gap-x-6 gap-y-2 lg:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className={`text-xs ${t2}`} htmlFor="proxy-www-url">www</label>
                <span className={`text-xs font-mono ${proxyStatusCls(wwwOk)}`}>{proxyStatusLabel(wwwOk)}</span>
              </div>
              <input
                id="proxy-www-url"
                type="text"
                value={wwwProxyUrl}
                onChange={(e) => setWwwProxyUrl(e.target.value.trim())}
                spellCheck={false}
                title={t('www proxy base URL')}
                placeholder={DEFAULT_WWW_PROXY}
                className={`w-full ${inp} border rounded-lg px-2 py-1.5 font-mono text-[11px] ${BRAND.focusBorder}`}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className={`text-xs ${t2}`} htmlFor="proxy-data-url">data</label>
                <span className={`text-xs font-mono ${proxyStatusCls(dataOk)}`}>{proxyStatusLabel(dataOk)}</span>
              </div>
              <input
                id="proxy-data-url"
                type="text"
                value={dataProxyUrl}
                onChange={(e) => setDataProxyUrl(e.target.value.trim())}
                spellCheck={false}
                title={t('data proxy base URL')}
                placeholder={DEFAULT_DATA_PROXY}
                className={`w-full ${inp} border rounded-lg px-2 py-1.5 font-mono text-[11px] ${BRAND.focusBorder}`}
              />
            </div>
          </div>
          <div className={`text-[10px] space-y-0.5 font-mono ${mt}`}>
            <div>{t('probed www: {base}', { base: wwwBase || '-' })}</div>
            <div>{t('probed data: {base}', { base: dataBase || '-' })}</div>
            {company && <div className="pt-1 break-all">{company.ticker} · {company.title} · CIK {company.cik}</div>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setWwwProxyUrl(DEFAULT_WWW_PROXY);
                setDataProxyUrl(DEFAULT_DATA_PROXY);
              }}
              className={button}
              title={t('Reset proxy URLs to defaults')}
            >
              ↺ {t('Reset proxy URLs to defaults')}
            </button>
            <button type="button" onClick={onProxyRetry} className={button} title={t('↻ Retry')}>
              {t('↻ Retry')}
            </button>
          </div>
          {local && (
            <div className={mt}>
              <ProxyHelp codeClass={BRAND.mono} />
            </div>
          )}
        </div>
      </Section>
    </div>
  );
}
