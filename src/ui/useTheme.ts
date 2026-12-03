/// <reference lib="esnext" />
// Theme state of the toolbar button; system mode listens to the OS 'change' event
// copied from accounts src/viewer/ui/useTheme.ts, pattern theme-toggle
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { DARK_QUERY, isDarkTheme, nextThemeMode, readThemeMode, saveThemeMode, type ThemeMode } from '../shared/theme';

const storage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};
const systemDarkNow = (): boolean => {
  try {
    return globalThis.matchMedia?.(DARK_QUERY).matches ?? false;
  } catch {
    return false;
  }
};

export type Theme = { mode: ThemeMode; systemDark: boolean; dark: boolean; cycle: () => void };

export function useTheme(): Theme {
  const [mode, setMode] = useState<ThemeMode>(() => readThemeMode(storage()));
  const [systemDark, setSystemDark] = useState(systemDarkNow);

  useEffect(() => {
    const mq = globalThis.matchMedia?.(DARK_QUERY);
    if (!mq) return undefined;
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const dark = isDarkTheme(mode, systemDark);
  // a layout effect: the class moves before any child's useEffect([dark]) reads the CSS variables
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.dataset.themeMode = mode;
  }, [dark, mode]);

  const cycle = useCallback(() => {
    setMode((m) => {
      const next = nextThemeMode(m);
      saveThemeMode(storage(), next);
      return next;
    });
  }, []);

  return { mode, systemDark, dark, cycle };
}
