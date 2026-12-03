/// <reference lib="esnext" />
// The icon switches: one round button whose icon is its state, a click moves to the next one. The navbar and ⚙️ Settings
// draw the same component, so both always show the same state (rules/reusable-components.md). The words of each button
// are its title and its accessible name: an emoji alone says nothing to a reader. Its words are translated by the
// `translate` prop until the i18n PR of P4
// copied from accounts src/viewer/ui/IconButtons.tsx (ThemeButton), pattern theme-toggle
import * as React from 'react';
import { themeIcon, themeTitle } from '../shared/theme';
import type { Theme } from './useTheme';

/** the theme: light -> dark -> system, the icon of shared/theme themeIcon (system carries an "A") */
export function ThemeButton({ theme, translate }: { theme: Pick<Theme, 'mode' | 'systemDark' | 'cycle'>; translate: (text: string) => string }) {
  const icon = themeIcon(theme.mode, theme.systemDark);
  // shared/theme stays free of the app's words: its English title is the key of the Russian line
  const text = translate(themeTitle(theme.mode, theme.systemDark));
  return (
    <button type="button" onClick={theme.cycle} title={text} aria-label={text} data-theme-button={theme.mode} className="tb sun">
      <span className="relative inline-flex">
        {icon.icon}
        {icon.auto && <span className="absolute -right-2 -top-1.5 text-[8px] font-bold leading-none">A</span>}
      </span>
    </button>
  );
}
