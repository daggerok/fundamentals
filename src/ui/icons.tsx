/// <reference lib="esnext" />
// Line icons for the card corners (owner 2026-11-24 in accounts: the ⤢ glyph was too small, then a bit too big): an
// 18 px box whose drawing (13.5 px) is as tall as the capitals of a card title; the text colour
// copied from accounts src/viewer/ui/icons.tsx, pattern cards (ExpandIcon, CloseIcon, CORNER_BUTTON; the other icons are
// accounts-only)
import * as React from 'react';

const svg = (children: React.ReactNode, size = 'size-[18px]') => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={size} aria-hidden>{children}</svg>
);
export const ExpandIcon = () => svg(<><path d="M15 3h6v6" /><path d="M9 21H3v-6" /><path d="M21 3l-7 7" /><path d="M3 21l7-7" /></>);
/** ✕; `size` for a small one inside a chip (Compare's companies) */
export const CloseIcon = ({ size }: { size?: string } = {}) => svg(<path d="M18 6 6 18M6 6l12 12" />, size);
/** a window over the page (the Stocks app in a window, ui/StocksLink.tsx): a frame with a title bar and two dots, not ⤢,
 * since nothing of this page grows (owner 2026-12-04: "its not zoomed") */
export const WindowIcon = ({ size }: { size?: string } = {}) => svg(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /><path d="M6.5 6.5h.01M9.5 6.5h.01" /></>, size);
/** Compare: two arrows the opposite ways (the ⇄ of the old chip, drawn as a line icon) */
export const CompareIcon = ({ size }: { size?: string } = {}) => svg(<><path d="M7 3 3 7l4 4" /><path d="M3 7h14" /><path d="M17 13l4 4-4 4" /><path d="M21 17H7" /></>, size);
/** Export: an arrow down into a tray, the common sign of a download (owner 2026-12-04: one icon for Export everywhere,
 * the word in the tooltip); Import is the same tray with the arrow up */
export const ExportIcon = () => svg(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>);
export const ImportIcon = () => svg(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></>);
/** done (Copied) */
export const CheckIcon = () => svg(<path d="M5 12.5l4.5 4.5L19 7.5" />);

// the corner icon (owner 2026-11-24: "same spacing" as the title): measured live, the title's first letter starts 26 px
// from the left and 28 px from the top of the card. The drawing keeps 2.25 px inside its 18 px box and the button 4 px
// of padding, so the right margin of -5px lands the drawing 26 px from the right; centred on the title's line it starts
// 28 px from the top. No background on hover, only the colour, so it reads as an icon, not a button. On a touch screen
// its invisible hit area is 44 px tall (index.css .hit), the 26 px button was easy to miss
// no focus box on an icon, ever (owner 2026-12-01: "do not select like so any icons"): the keys see the focus as the brand colour
export const CORNER_BUTTON = 'hit [--hit-y:9px] -my-1 -ml-1 -mr-[5px] grid flex-none place-items-center p-1 text-slate-500 outline-none transition-colors hover:text-slate-900 keys-focus:text-[var(--brand)] dark:text-slate-400 dark:hover:text-white';
/** an icon button beside the corner one (⬇ Export before ⤢): the same look and hit area without the corner margins */
export const ICON_BUTTON = 'hit [--hit-y:9px] -my-1 grid flex-none place-items-center p-1 text-slate-500 outline-none transition-colors hover:text-slate-900 keys-focus:text-[var(--brand)] disabled:cursor-default disabled:opacity-40 disabled:hover:text-slate-500 dark:text-slate-400 dark:hover:text-white';
