/// <reference lib="esnext" />
// Embed mode (owner 2026-12-04: the fundamentals charts of a ticker inside the Overview tab of the Stocks ticker page, the
// way accounts embeds Stocks): `?t=NFLX&embed=1&theme=dark|light&lang=en|ru` shows only the company and its sections,
// read from the published cache, and tells the page around it its height and whether the company has data at all. The
// theme and the language of the address are this page's only, the saved choices stay (src/index.html boot script,
// app/i18n showLang). `p` and `v` work as on the full page, annual charts by default. `head=0` (owner 2026-12-07: the
// statement tabs of the Stocks ticker page "with better page content and without navbar") leaves the company header out;
// the page around it also learns where each section starts, so its tabs follow the scroll, and the wheel and the touch over
// the frame, for its pull past the top (pullPoster). Pure: the App shell is ui/EmbedApp.tsx
// shape of Stocks' embed mode (investments/Stocks src/main.tsx EMBED), the messages are fundamentals' own
import type { Lang } from './i18n';
import type { Mode, View } from './prefs';
import { readUrlState } from './url-state';

export type Embed = {
  /** the company asked for, '' for none or junk (it answers missing) */
  ticker: string;
  mode: Mode;
  view: View;
  /** the theme of the page around it, null: the saved one */
  theme: 'dark' | 'light' | null;
  /** the language of the page around it, null: the saved one */
  lang: Lang | null;
  /** the company header card above the sections; `head=0` leaves it out */
  header: boolean;
  /** the page around it is a card: section cards drawn flat on its colour; surface=flat */
  flat: boolean;
};

/** the embed mode of an address, or null for the full page; `?embed=1` only */
export function readEmbed(search: string): Embed | null {
  const q = new URLSearchParams(search);
  if (q.get('embed') !== '1') return null;
  const url = readUrlState(search);
  const theme = q.get('theme');
  const lang = q.get('lang');
  return {
    ticker: url.ticker ?? '',
    mode: url.mode ?? 'Y',
    view: url.view ?? 'C',
    theme: theme === 'dark' || theme === 'light' ? theme : null,
    lang: lang === 'en' || lang === 'ru' ? lang : null,
    header: q.get('head') !== '0',
    flat: q.get('surface') === 'flat',
  };
}

export const HEIGHT_MESSAGE = 'fundamentals:height';
export const MISSING_MESSAGE = 'fundamentals:missing';
export const SECTIONS_MESSAGE = 'fundamentals:sections';

export type HeightMessage = { type: typeof HEIGHT_MESSAGE; ticker: string; height: number };
export type MissingMessage = { type: typeof MISSING_MESSAGE; ticker: string };
/** where each statement section starts, px from the top of the content: income, cash, balance, pershare */
export type SectionsMessage = { type: typeof SECTIONS_MESSAGE; ticker: string; tops: Record<string, number> };

/** the full height of the content in whole px (rounded up, so the frame never scrolls by a fraction) */
export const heightMessage = (ticker: string, height: number): HeightMessage => ({
  type: HEIGHT_MESSAGE,
  ticker,
  height: Math.max(0, Math.ceil(Number.isFinite(height) ? height : 0)),
});

/** no published data for the company, or it failed to load: the page around hides the block */
export const missingMessage = (ticker: string): MissingMessage => ({ type: MISSING_MESSAGE, ticker });

/** the tops of the sections in whole px (rounded down, so a scroll to one never lands under its first line) */
export const sectionsMessage = (ticker: string, tops: Record<string, number>): SectionsMessage => {
  const out: Record<string, number> = {};
  Object.keys(tops).forEach((k) => { const v = tops[k]!; if (Number.isFinite(v)) out[k] = Math.max(0, Math.floor(v)); });
  return { type: SECTIONS_MESSAGE, ticker, tops: out };
};

type Target = { postMessage: (message: unknown, targetOrigin: string) => void };

/**
 * posts the height on each change, nothing when it did not change (a ResizeObserver fires for widths too); `target` is
 * window.parent, which is the page itself outside a frame
 */
export function heightPoster(ticker: string, target: Target): (height: number) => void {
  let last = -1;
  return (height) => {
    const msg = heightMessage(ticker, height);
    if (msg.height === last) return;
    last = msg.height;
    target.postMessage(msg, '*');
  };
}

/** posts the section tops on each change, nothing when they did not change; `target` as in heightPoster */
export function sectionsPoster(ticker: string, target: Target): (tops: Record<string, number>) => void {
  let last = '';
  return (tops) => {
    const msg = sectionsMessage(ticker, tops);
    const key = JSON.stringify(msg.tops);
    if (key === last || key === '{}') return;
    last = key;
    target.postMessage(msg, '*');
  };
}

export const WHEEL_MESSAGE = 'fundamentals:wheel';
export const TOUCH_MESSAGE = 'fundamentals:touch';
export type TouchPhase = 'start' | 'move' | 'end' | 'cancel';
export type WheelMessage = { type: typeof WHEEL_MESSAGE; ticker: string; deltaY: number };
export type TouchMessage = { type: typeof TOUCH_MESSAGE; ticker: string; phase: TouchPhase; y: number };

/**
 * a wheel or a touch over a framed page never reaches the page around it (events stay in their document), so its pull
 * past the top cannot see them: wheels add up to one message per `schedule` run (an animation frame), a touch start,
 * end and cancel go at once, moves once per run with the last y
 */
export function pullPoster(ticker: string, target: Target, schedule: (run: () => void) => void): { wheel: (deltaY: number) => void; touch: (phase: TouchPhase, y: number) => void } {
  let sum = 0;
  let moveY: number | null = null;
  let waiting = false;
  const flush = () => {
    waiting = false;
    if (sum !== 0) { const m: WheelMessage = { type: WHEEL_MESSAGE, ticker, deltaY: sum }; target.postMessage(m, '*'); }
    if (moveY !== null) { const m: TouchMessage = { type: TOUCH_MESSAGE, ticker, phase: 'move', y: moveY }; target.postMessage(m, '*'); }
    sum = 0;
    moveY = null;
  };
  const ask = () => { if (!waiting) { waiting = true; schedule(flush); } };
  return {
    wheel: (deltaY) => { if (!Number.isFinite(deltaY) || deltaY === 0) return; sum += deltaY; ask(); },
    touch: (phase, y) => {
      if (!Number.isFinite(y)) return;
      if (phase === 'move') { moveY = y; ask(); return; }
      moveY = null;
      const m: TouchMessage = { type: TOUCH_MESSAGE, ticker, phase, y };
      target.postMessage(m, '*');
    },
  };
}
