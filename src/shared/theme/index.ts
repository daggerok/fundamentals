/// <reference lib="esnext" />
// Theme modes of the toolbar button: light -> dark -> system -> light.
// system follows matchMedia('(prefers-color-scheme: dark)'). Pattern of theme-utils in daggerok/youtube,
// with its clock-based "auto" replaced by the OS setting. The inline script in src/index.html
// repeats isDarkTheme(readThemeMode(...)) in a few lines; src/theme-inline.test.ts keeps both in step.
// copied from accounts src/shared/theme/index.ts, pattern theme-toggle (the palette part comes with the palette PR)
export const THEME_MODES = ['light', 'dark', 'system'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export const THEME_KEY = 'fundamentals-theme';
export const DEFAULT_THEME_MODE: ThemeMode = 'system';
export const DARK_QUERY = '(prefers-color-scheme: dark)';

export const isThemeMode = (v: unknown): v is ThemeMode => typeof v === 'string' && (THEME_MODES as readonly string[]).indexOf(v) >= 0;

export const nextThemeMode = (m: ThemeMode): ThemeMode => (m === 'light' ? 'dark' : m === 'dark' ? 'system' : 'light');

export const isDarkTheme = (m: ThemeMode, systemDark: boolean): boolean => (m === 'system' ? systemDark : m === 'dark');

// The icon is the theme in use, like every icon switch of the app (accounts, owner 2026-11-25: "if I see some button it
// should represent what is enabled"): a sun for light, a moon for dark, and for system the one the system shows now with
// an "A" badge. The title says what a click does
export const themeIcon = (m: ThemeMode, systemDark: boolean): { icon: string; auto: boolean } =>
  m === 'system' ? { icon: systemDark ? '🌙' : '☀', auto: true } : { icon: m === 'dark' ? '🌙' : '☀', auto: false };

export const themeTitle = (m: ThemeMode, systemDark: boolean): string =>
  m === 'light'
    ? 'Light theme. Click: dark theme'
    : m === 'dark'
      ? 'Dark theme. Click: system theme'
      : `System theme, now ${systemDark ? 'dark' : 'light'}. Click: light theme`;

type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

export function readThemeMode(storage: KeyValue | undefined): ThemeMode {
  try {
    const v = storage?.getItem(THEME_KEY);
    return isThemeMode(v) ? v : DEFAULT_THEME_MODE;
  } catch {
    return DEFAULT_THEME_MODE;
  }
}

export function saveThemeMode(storage: KeyValue | undefined, m: ThemeMode): void {
  try {
    storage?.setItem(THEME_KEY, m);
  } catch {
    // private window or blocked storage: the choice lives until reload
  }
}
