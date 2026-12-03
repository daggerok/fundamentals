/// <reference lib="esnext" />
// The choices of the dashboard, remembered per browser until reset (accounts app/prefs.ts shape, UI review U28): one
// typed record under `fundamentals.prefs`, read once with junk cleaned field by field. The theme, the palette, the
// language and the proxy URLs keep their own keys. Every key starts with the app's name: daggerok.github.io is one origin
// for all the owner's apps (rules/shared-origin-storage.md); the earlier sec-* names are moved once by app/migrate.ts
// adapted from accounts src/viewer/app/prefs.ts, pattern namespaced browser storage
import { defaultDataSource, type PageLocation } from './source';

/** Y annual, Q quarterly (with a TTM column), I interim periods of a 6-K filer */
export type Mode = 'Y' | 'Q' | 'I';
/** T tables, C charts */
export type View = 'T' | 'C';
/** CACHE = same-origin ./data/fundamentals/{TICKER}.json (GitHub Pages); LIVE = SEC via proxy */
export type DataSource = 'cache' | 'live';

export const PREFS_KEY = 'fundamentals.prefs';
export const THEME_KEY = 'fundamentals-theme';
export const PALETTE_KEY = 'fundamentals-palette';
export const LANG_KEY = 'fundamentals.lang';
/** the proxy URLs typed in Settings: setup, not view (Reset view keeps them, Full reset removes them) */
export const PROXY_WWW_KEY = 'fundamentals.proxy-www';
export const PROXY_DATA_KEY = 'fundamentals.proxy-data';

export type Prefs = {
  /** the ticker in the search field */
  ticker: string;
  mode: Mode;
  view: View;
  /** the text size factor of the tables and charts (0.7 to 1.5; the slider of Settings and of each section head) */
  scale: number;
  dataSource: DataSource;
  preferUsd: boolean;
};

/** the text size slider (0 to 100) and its factor: 0 is 70%, 50 is 110% (the default), 100 is 150% */
export const sliderToScale = (v: number): number => Math.round((0.7 + (v / 100) * 0.8) * 1000) / 1000;
export const scaleToSlider = (scale: number): number => Math.round(((scale - 0.7) / 0.8) * 100);
export const DEFAULT_SCALE = sliderToScale(50);

const MODES: readonly string[] = ['Y', 'Q', 'I'];
const isScale = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0.7 && v <= 1.5;

/** a stored record cleaned field by field: a field that is missing or junk takes its default */
export function cleanPrefs(raw: unknown, loc: PageLocation): Prefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    ticker: typeof p.ticker === 'string' && p.ticker ? p.ticker : 'AAPL',
    mode: typeof p.mode === 'string' && MODES.includes(p.mode) ? (p.mode as Mode) : 'Y',
    view: p.view === 'T' || p.view === 'C' ? p.view : 'C',
    scale: isScale(p.scale) ? p.scale : DEFAULT_SCALE,
    dataSource: p.dataSource === 'cache' || p.dataSource === 'live' ? p.dataSource : defaultDataSource(loc),
    preferUsd: p.preferUsd === true,
  };
}

type Read = Pick<Storage, 'getItem'>;
type Write = Pick<Storage, 'setItem'>;

export function loadPrefs(storage: Read | undefined, loc: PageLocation): Prefs {
  try {
    return cleanPrefs(JSON.parse(storage?.getItem(PREFS_KEY) || '{}'), loc);
  } catch {
    return cleanPrefs({}, loc);
  }
}

export function savePrefs(storage: Write | undefined, prefs: Prefs): void {
  try {
    storage?.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // private window or a full storage: the choices live until reload
  }
}

/** a stored text, or null when there is none or the storage is blocked */
export function readKey(storage: Read | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function saveKey(storage: Write | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // private window: this session only
  }
}

/** Reset view: the choices, theme, palette and language back to their defaults; the proxy URLs and the cached company stay */
export const VIEW_KEYS = [PREFS_KEY, THEME_KEY, PALETTE_KEY, LANG_KEY];

export function resetView(storage: Pick<Storage, 'removeItem'> | undefined = globalThis.localStorage, reload: () => void = () => location.reload()): void {
  try {
    VIEW_KEYS.forEach((k) => storage?.removeItem(k));
  } catch {
    // private window
  }
  reload();
}
