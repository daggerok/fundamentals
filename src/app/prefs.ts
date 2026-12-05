/// <reference lib="esnext" />
// The choices of the dashboard, remembered per browser until reset (accounts app/prefs.ts shape, UI review U28): one
// typed record under `fundamentals.prefs`, read once with junk cleaned field by field. The theme, the palette, the
// language and the proxy URLs keep their own keys. Every key starts with the app's name: daggerok.github.io is one origin
// for all the owner's apps (rules/shared-origin-storage.md); the earlier sec-* names are moved once by app/migrate.ts
// adapted from accounts src/viewer/app/prefs.ts, pattern namespaced browser storage
import { PALETTE_KEY, THEME_KEY } from '../shared/theme';
import { createStore } from '../shared/store';
import { cleanOverrides, layered, setOverride, type Overrides } from './overrides';
import { isPeriod, lineOf, type Period } from './period';
import { isColourBy, type ColourBy } from './verdict-look';
import { DEFAULT_Q_LINE, Q_LINES, type QLine } from './quarters';
import { defaultDataSource, type PageLocation } from './source';
import { reloadClean } from './url-state';

/** Y annual, Q quarterly (with a TTM column), I interim periods of a 6-K filer */
export type Mode = 'Y' | 'Q' | 'I';
/** T tables, C charts */
export type View = 'T' | 'C';
/** CACHE = same-origin ./data/fundamentals/{TICKER}.json (GitHub Pages); LIVE = SEC via proxy */
export type DataSource = 'cache' | 'live';

export const PREFS_KEY = 'fundamentals.prefs';
export const LANG_KEY = 'fundamentals.lang';
/** the proxy URLs typed in Settings: setup, not view (Reset view keeps them, Full reset removes them) */
export const PROXY_WWW_KEY = 'fundamentals.proxy-www';
export const PROXY_DATA_KEY = 'fundamentals.proxy-data';

export type Prefs = {
  /** the ticker in the search field */
  ticker: string;
  mode: Mode;
  view: View;
  /** the text size factor of the tables and charts, one of SCALE_STEPS (A- and A+ in Settings) */
  scale: number;
  dataSource: DataSource;
  preferUsd: boolean;
  /** Q mode charts: the TTM line (default) or each quarter (app/quarters.ts QLine), the navbar's choice with `mode` */
  qLine: QLine;
  /** a chart's own period by metric key, set in its big view, cleared by the navbar (app/period.ts, app/overrides.ts) */
  periodOverrides: Overrides<Period>;
  /** the charts coloured by their verdict (default) or by their section (Settings, app/verdict-look.ts) */
  colourBy: ColourBy;
};

/** the earlier text size slider (0 to 100) as a factor: 0 is 70%, 50 is 110%, 100 is 150% (app/migrate.ts reads it once) */
export const sliderToScale = (v: number): number => Math.round((0.7 + (v / 100) * 0.8) * 1000) / 1000;

/**
 * The text size steps of Settings (UI review U27: A- and A+ with a reset, 100% by default; the slider in every section
 * head is gone). A stored factor between the steps (the earlier slider) takes the nearest one, the lower on a tie
 */
export const SCALE_STEPS: readonly number[] = [0.8, 0.9, 1, 1.1, 1.25, 1.5];
export const DEFAULT_SCALE = 1;
export const snapScale = (v: number): number =>
  SCALE_STEPS.reduce((best, step) => (Math.abs(step - v) < Math.abs(best - v) - 1e-9 ? step : best), SCALE_STEPS[0]!);
/** the next step up (1) or down (-1); the ends stay */
export const stepScale = (v: number, dir: 1 | -1): number => SCALE_STEPS[Math.min(SCALE_STEPS.length - 1, Math.max(0, SCALE_STEPS.indexOf(snapScale(v)) + dir))]!;

const MODES: readonly string[] = ['Y', 'Q', 'I'];
const isQLine = (v: unknown): v is QLine => typeof v === 'string' && (Q_LINES as readonly string[]).includes(v);
const isScale = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0.7 && v <= 1.5;

/** a stored record cleaned field by field: a field that is missing or junk takes its default */
export function cleanPrefs(raw: unknown, loc: PageLocation): Prefs {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    ticker: typeof p.ticker === 'string' && p.ticker ? p.ticker : 'AAPL',
    mode: typeof p.mode === 'string' && MODES.includes(p.mode) ? (p.mode as Mode) : 'Y',
    view: p.view === 'T' || p.view === 'C' ? p.view : 'C',
    scale: isScale(p.scale) ? snapScale(p.scale) : DEFAULT_SCALE,
    dataSource: p.dataSource === 'cache' || p.dataSource === 'live' ? p.dataSource : defaultDataSource(loc),
    preferUsd: p.preferUsd === true,
    qLine: isQLine(p.qLine) ? p.qLine : DEFAULT_Q_LINE,
    // the earlier qLineOverrides held Quarters or TTM only, both are periods
    periodOverrides: cleanOverrides(p.periodOverrides ?? p.qLineOverrides, isPeriod),
    colourBy: isColourBy(p.colourBy) ? p.colourBy : 'verdict',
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

/**
 * The text size in use: Settings changes it without drawing the dashboard again, the sizes of the cards are CSS
 * (calc with var(--scale)). App seeds it from the saved prefs and writes it with them
 */
export const textScale = createStore<number>(DEFAULT_SCALE);

/** a step of Settings: the store, the --scale variable of <html> and the saved prefs record */
export function setTextScale(v: number, storage: (Read & Write) | undefined = globalThis.localStorage): void {
  const scale = snapScale(v);
  textScale.set(scale);
  applyTextScale(scale);
  try {
    const raw: unknown = JSON.parse(storage?.getItem(PREFS_KEY) || '{}');
    storage?.setItem(PREFS_KEY, JSON.stringify({ ...(raw && typeof raw === 'object' ? raw : {}), scale }));
  } catch {
    // private window or junk: the next save of App writes the whole record
  }
}

/**
 * The period of the charts (owner 2026-12-04: one switch Annual | Quarters | TTM | Interim, app/period.ts): the page's
 * line of the quarterly charts (the navbar's Quarters or TTM, the period itself is App's `mode`) and the own period of a
 * chart set in its big view; a click in the navbar puts every chart back on the page's period. App seeds the store from
 * the saved prefs and saves it with them
 */
export type ChartPeriods = Readonly<{ line: QLine; overrides: Overrides<Period> }>;
export const chartPeriods = createStore<ChartPeriods>({ line: DEFAULT_Q_LINE, overrides: {} });

/** the store and both fields of the saved prefs record */
function saveChartPeriods(next: ChartPeriods, storage: (Read & Write) | undefined): void {
  chartPeriods.set(next);
  try {
    const raw: unknown = JSON.parse(storage?.getItem(PREFS_KEY) || '{}');
    const { qLineOverrides: _old, ...rest } = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    storage?.setItem(PREFS_KEY, JSON.stringify({ ...rest, qLine: next.line, periodOverrides: next.overrides }));
  } catch {
    // private window or junk: the next save of App writes the whole record
  }
}

/** a click in the navbar: Quarters or TTM is the page's line (Annual and Interim keep it), every chart's own period cleared */
export function setPagePeriod(p: Period, storage: (Read & Write) | undefined = globalThis.localStorage): void {
  saveChartPeriods({ line: lineOf(p, chartPeriods.get().line), overrides: {} }, storage);
}

/** a click in the big view of chart `id` (its metric key): its own period; `page` is the page's period as this chart
 * draws it, choosing it again is no own choice */
export function setChartPeriod(id: string, p: Period, page: Period, storage: (Read & Write) | undefined = globalThis.localStorage): void {
  const now = chartPeriods.get();
  saveChartPeriods({ line: now.line, overrides: setOverride(layered(page, now.overrides), id, p).overrides }, storage);
}

/** what colours the charts (Settings): App seeds it from the saved prefs; a choice is saved at once */
export const chartColourBy = createStore<ColourBy>('verdict');

export function setColourBy(v: ColourBy, storage: (Read & Write) | undefined = globalThis.localStorage): void {
  chartColourBy.set(v);
  try {
    const raw: unknown = JSON.parse(storage?.getItem(PREFS_KEY) || '{}');
    storage?.setItem(PREFS_KEY, JSON.stringify({ ...(raw && typeof raw === 'object' ? raw : {}), colourBy: v }));
  } catch {
    // private window or junk: the next save of App writes the whole record
  }
}

/** --scale on <html>: the font sizes of the tables and charts read it (index.css, ui/MetricTable.tsx, ui/MetricChart.tsx) */
export function applyTextScale(scale: number): void {
  document.documentElement.style.setProperty('--scale', String(scale));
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

/** Reset view: the choices, theme, palette and language back to their defaults; the proxy URLs and the cached company stay; the address loses its company, period and view (app/url-state.ts) */
export const VIEW_KEYS = [PREFS_KEY, THEME_KEY, PALETTE_KEY, LANG_KEY];

export function resetView(storage: Pick<Storage, 'removeItem'> | undefined = globalThis.localStorage, reload: () => void = reloadClean): void {
  try {
    VIEW_KEYS.forEach((k) => storage?.removeItem(k));
  } catch {
    // private window
  }
  reload();
}
