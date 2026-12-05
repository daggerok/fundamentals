/// <reference lib="esnext" />
// Embed mode (owner 2026-12-04: the fundamentals charts of a ticker inside the Overview tab of the Stocks ticker page, the
// way accounts embeds Stocks): `?t=NFLX&embed=1&theme=dark|light&lang=en|ru` shows only the company and its sections,
// read from the published cache, and tells the page around it its height and whether the company has data at all. The
// theme and the language of the address are this page's only, the saved choices stay (src/index.html boot script,
// app/i18n showLang). `p` and `v` work as on the full page, annual charts by default. Pure: the App shell is ui/EmbedApp.tsx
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
  };
}

export const HEIGHT_MESSAGE = 'fundamentals:height';
export const MISSING_MESSAGE = 'fundamentals:missing';

export type HeightMessage = { type: typeof HEIGHT_MESSAGE; ticker: string; height: number };
export type MissingMessage = { type: typeof MISSING_MESSAGE; ticker: string };

/** the full height of the content in whole px (rounded up, so the frame never scrolls by a fraction) */
export const heightMessage = (ticker: string, height: number): HeightMessage => ({
  type: HEIGHT_MESSAGE,
  ticker,
  height: Math.max(0, Math.ceil(Number.isFinite(height) ? height : 0)),
});

/** no published data for the company, or it failed to load: the page around hides the block */
export const missingMessage = (ticker: string): MissingMessage => ({ type: MISSING_MESSAGE, ticker });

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
