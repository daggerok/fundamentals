/// <reference lib="esnext" />
// The size of a metric chart (ui/MetricChart.tsx): in its tile of a section's grid and drawn big in the window that its
// ⤢ opens (ui/Zoom.tsx, owner 2026-12-03: "we must have it for each individual chart but not for the card")

/** a chart in its tile: 40 % of its width, 140 to 200 px tall */
export const tileHeight = (width: number): number => Math.round(Math.max(140, Math.min(200, width * 0.4)));

/** the window: 16 px off each side of the screen, at most 96 % of it and 100rem (ui/Zoom.tsx p-4, max-w) */
const windowWidth = (viewportW: number): number => Math.min(viewportW - 32, viewportW * 0.96, 1600);
/** the window's border and padding on both sides (index.css .card: 1 px and 1.5rem) */
const WINDOW_INSET_X = 50;
/** what the window takes from the screen's height besides the chart: its 16 px margins, padding, border, head and gap */
const WINDOW_INSET_Y = 130;

/**
 * the drawing width of a big chart before its box is measured, so the window grows to its real size at once instead of
 * jumping when the measure arrives
 */
export const bigWidth = (viewportW: number): number => Math.max(200, Math.floor(windowWidth(viewportW) - WINDOW_INSET_X));

/** a big chart: 45 % of its width, no taller than the window leaves of the screen, at least 220 px */
export const bigHeight = (width: number, viewportH: number): number =>
  Math.round(Math.max(220, Math.min(width * 0.45, viewportH - WINDOW_INSET_Y)));
