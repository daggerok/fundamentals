/// <reference lib="esnext" />
// The keys of this app had no app name until 2026-12 (sec-dash-prefs, sec-lang, ...): on daggerok.github.io, one origin
// for all the owner's apps, a bare name can clash and the 0.8 to 4 MB of facts in sec-dash-cache took most of the shared
// localStorage quota (UI review U28). Everything is moved once to the fundamentals names: the choices split into
// fundamentals.prefs, fundamentals-theme and fundamentals-palette, the language and the proxy URLs are copied, the facts
// cache is dropped (the saved ticker loads again; the facts live in IndexedDB now, app/cache.ts). A value already under the
// new name wins; every earlier key is removed with removeItem, one by one, never clear(). The only file that still
// names the earlier keys
// adapted from accounts src/shared/rename.ts (migrateStorage), pattern namespaced browser storage
import { PALETTE_KEY, THEME_KEY } from '../shared/theme';
import { LANG_KEY, PREFS_KEY, PROXY_DATA_KEY, PROXY_WWW_KEY, sliderToScale } from './prefs';

export const EARLIER_PREFS = 'sec-dash-prefs';
export const EARLIER_CACHE = 'sec-dash-cache';
/** the earlier key -> the new one, value copied as it is */
export const COPIED: Record<string, string> = {
  'sec-lang': LANG_KEY,
  'sec-proxy-www': PROXY_WWW_KEY,
  'sec-proxy-data': PROXY_DATA_KEY,
};

/**
 * The earlier record { ticker, mode, view, dark, colorTheme, scaleSlider, dataSource, preferUsd } split into the new
 * keys: the choices (the slider position as its text size factor), the theme (dark true -> dark, false -> light) and
 * the palette (Emerald Ledger -> green, Indigo Desk -> indigo). A field that was not stored is left out, so its default holds
 */
export function splitEarlierPrefs(old: Record<string, unknown>): { prefs: Record<string, unknown>; theme?: 'dark' | 'light'; palette?: 'green' | 'indigo' } {
  const prefs: Record<string, unknown> = {};
  (['ticker', 'mode', 'view', 'dataSource', 'preferUsd'] as const).forEach((k) => {
    if (old[k] !== undefined) prefs[k] = old[k];
  });
  if (typeof old.scaleSlider === 'number' && Number.isFinite(old.scaleSlider)) prefs.scale = sliderToScale(old.scaleSlider);
  const theme = old.dark === true ? 'dark' : old.dark === false ? 'light' : undefined;
  const palette = old.colorTheme === 'options-desk' ? 'indigo' : old.colorTheme === 'fundamentals' ? 'green' : undefined;
  return { prefs, ...(theme ? { theme } : {}), ...(palette ? { palette } : {}) };
}

type Storage4 = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Moves every earlier key once (see the header); returns how many new keys were written */
export function migrateEarlierKeys(storage: Storage4): number {
  let moved = 0;
  const put = (key: string, value: string) => {
    if (storage.getItem(key) !== null) return;
    storage.setItem(key, value);
    moved += 1;
  };
  const raw = storage.getItem(EARLIER_PREFS);
  if (raw !== null) {
    try {
      const old = JSON.parse(raw);
      if (old && typeof old === 'object' && !Array.isArray(old)) {
        const { prefs, theme, palette } = splitEarlierPrefs(old);
        if (Object.keys(prefs).length) put(PREFS_KEY, JSON.stringify(prefs));
        if (theme) put(THEME_KEY, theme);
        if (palette) put(PALETTE_KEY, palette);
      }
    } catch {
      // junk: nothing to carry over
    }
    storage.removeItem(EARLIER_PREFS);
  }
  Object.keys(COPIED).forEach((from) => {
    const v = storage.getItem(from);
    if (v === null) return;
    put(COPIED[from]!, v);
    storage.removeItem(from);
  });
  // the facts are not copied: up to 4 MB in the shared quota, and the saved ticker loads again in 55 to 100 ms
  storage.removeItem(EARLIER_CACHE);
  return moved;
}
