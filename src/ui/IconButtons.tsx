/// <reference lib="esnext" />
// The icon switches: one round button whose icon is its state, a click moves to the next one. The navbar and ⚙️ Settings
// draw the same component, so both always show the same state (rules/reusable-components.md). The words of each button
// are its title and its accessible name: an emoji alone says nothing to a reader
// copied from accounts src/viewer/ui/IconButtons.tsx (ThemeButton, LangButton), patterns theme-toggle and i18n-en-ru
import * as React from 'react';
import { LANG_FLAGS, lang, setLang, t } from '../app/i18n';
import { themeIcon, themeTitle } from '../shared/theme';
import type { Theme } from './useTheme';
import { ProxyDots, type ProxyState } from './ProxyDots';
import { useStore } from './useStore';
import type { Verdict } from '../app/verdict';
import { GLYPH, verdictColor } from '../app/verdict-look';

/** the theme: light -> dark -> system, the icon of shared/theme themeIcon (system carries an "A") */
export function ThemeButton({ theme }: { theme: Pick<Theme, 'mode' | 'systemDark' | 'cycle'> }) {
  const icon = themeIcon(theme.mode, theme.systemDark);
  // shared/theme stays free of the app's words: its English title is the key of the Russian line (i18n.test.ts)
  const text = t(themeTitle(theme.mode, theme.systemDark));
  return (
    <button type="button" onClick={theme.cycle} title={text} aria-label={text} data-theme-button={theme.mode} className="tb sun">
      <span className="relative inline-flex">
        {icon.icon}
        {icon.auto && <span data-auto className="absolute -right-1.5 -top-1 text-[8px] font-bold leading-none">A</span>}
      </span>
    </button>
  );
}

/**
 * The debug log: the proxy dots are its icon (ui/ProxyDots.tsx), so the navbar shows the proxies' state without words of
 * its own (UI review U31); the title says the state in words. fundamentals' own button of this file
 */
export function LogButton({ open, state, onToggle }: { open: boolean; state: ProxyState; onToggle: () => void }) {
  const status = state.live ? t('Proxy status (www / data)') : t('Proxy status (www / data): disabled in CACHE mode');
  const words = state.live ? `${status}: ${state.wwwOk ? t('● online') : t('● offline')} / ${state.dataOk ? t('● online') : t('● offline')}` : status;
  return (
    <button type="button" onClick={onToggle} title={`${t('Open debug panel')}. ${words}`} aria-label={t('Open debug panel')} aria-expanded={open}
      aria-controls="debug-wrap" className={`tb ${open ? 'on' : ''}`} data-log-button>
      <ProxyDots {...state} />
    </button>
  );
}

/** the verdict panel from the sticky navbar, at any scroll position (Fable UI/UX spec 2026-12-04): the company verdict's
 * glyph in its colour; off with no company on screen and in Compare */
export function VerdictNavButton({ verdict, open, onToggle }: { verdict: Verdict | null; open: boolean; onToggle: () => void }) {
  const text = t('Why: the five areas behind the verdict');
  return (
    <button type="button" onClick={onToggle} disabled={!verdict} title={text} aria-label={text} aria-expanded={open} aria-controls="verdict-wrap"
      className={`tb ${open ? 'on' : ''} disabled:cursor-not-allowed disabled:opacity-40`} data-verdict-button={verdict ?? 'off'}>
      <span aria-hidden="true" className="text-base font-bold leading-none" style={{ color: verdict && verdict !== 'none' ? verdictColor(verdict).ink : 'var(--verdict-none)' }}>{verdict && verdict !== 'none' ? GLYPH[verdict] : GLYPH.good}</span>
    </button>
  );
}

/** the language: the flag of the one in use, a click takes the other */
export function LangButton() {
  const language = useStore(lang);
  const text = t('Language: English (click for Russian)');
  return (
    <button type="button" className="tb" aria-label={text} title={text} data-lang-button={language} onClick={() => setLang(language === 'en' ? 'ru' : 'en')}>
      <span aria-hidden="true" className="text-base leading-none">{LANG_FLAGS[language]}</span>
    </button>
  );
}

/** the Guide (ui/Guide.tsx): how the page works and the metric reference, pattern in-app-guide */
export function GuideButton({ open, onOpen }: { open: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} title={t('Guide and metric reference')} aria-label={t('Guide and metric reference')} aria-haspopup="dialog"
      aria-expanded={open} className={`tb ${open ? 'on' : ''}`} data-guide-button>
      📖
    </button>
  );
}
