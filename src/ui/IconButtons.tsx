/// <reference lib="esnext" />
// The icon switches: one round button whose icon is its state, a click moves to the next one. The navbar and ⚙️ Settings
// draw the same component, so both always show the same state (rules/reusable-components.md). The words of each button
// are its title and its accessible name: an emoji alone says nothing to a reader
// copied from accounts src/viewer/ui/IconButtons.tsx (ThemeButton, LangButton), patterns theme-toggle and i18n-en-ru
import * as React from 'react';
import { LANG_FLAGS, lang, setLang, t } from '../app/i18n';
import { themeIcon, themeTitle } from '../shared/theme';
import type { Theme } from './useTheme';
import { useStore } from './useStore';

/** the theme: light -> dark -> system, the icon of shared/theme themeIcon (system carries an "A") */
export function ThemeButton({ theme }: { theme: Pick<Theme, 'mode' | 'systemDark' | 'cycle'> }) {
  const icon = themeIcon(theme.mode, theme.systemDark);
  // shared/theme stays free of the app's words: its English title is the key of the Russian line (i18n.test.ts)
  const text = t(themeTitle(theme.mode, theme.systemDark));
  return (
    <button type="button" onClick={theme.cycle} title={text} aria-label={text} data-theme-button={theme.mode} className="tb sun">
      <span className="relative inline-flex">
        {icon.icon}
        {icon.auto && <span className="absolute -right-2 -top-1.5 text-[8px] font-bold leading-none">A</span>}
      </span>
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
