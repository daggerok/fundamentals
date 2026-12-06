/// <reference lib="esnext" />
// The size of a metric chart (ui/MetricChart.tsx): in its tile of a section's grid and drawn big in the window that its
// ⤢ opens (ui/Zoom.tsx, owner 2026-12-03: "we must have it for each individual chart but not for the card"). That window
// is the full screen view and the big chart takes all the height it leaves (owner 2026-12-05 in accounts: the zoomed
// chart was smaller than on its card, "fix should make it full screen view")

/** a chart in its tile: 40 % of its width, 140 to 200 px tall */
export const tileHeight = (width: number): number => Math.round(Math.max(140, Math.min(200, width * 0.4)));

/** the page gutter around the full screen window: 16 px, 24 px from lg (ui/Zoom.tsx p-4 lg:p-6) */
const gutter = (viewportW: number): number => (viewportW >= 1024 ? 24 : 16);
/** the window's border and padding on both sides (index.css .card: 1 px and 1.5rem) */
const WINDOW_INSET_X = 50;
/** what the window keeps of its own height besides the chart: border 2, padding 20 and 24, a head of 28 and the 12 px gap */
const WINDOW_INSET_Y = 86;

/**
 * the drawing width of a big chart before its box is measured, so the chart is drawn at its real size at once instead
 * of jumping when the measure arrives
 */
export const bigWidth = (viewportW: number): number => Math.max(200, Math.floor(viewportW - 2 * gutter(viewportW) - WINDOW_INSET_X));

/** the height of a big chart before its box is measured (and with no layout, in tests): what the window leaves, at least 200 px */
export const bigFallback = (viewportW: number, viewportH: number): number =>
  Math.max(200, Math.floor(viewportH - 2 * gutter(viewportW) - WINDOW_INSET_Y));

/**
 * the height of a chart in the full screen window: all the room its box measured, at least `least`; before the first
 * measure the `fallback` (the same rule as accounts app/fit.ts roomHeight)
 */
export const roomHeight = ({ measured, fallback, least = 200 }: { measured: number; fallback: number; least?: number }): number =>
  measured > 0 ? Math.max(least, Math.floor(measured)) : fallback;

/**
 * where the hover tip of a big chart with several lines stands (ui/CompareChart.tsx): inside the drawing beside the
 * crosshair, on its right in the left half and on its left in the right half, `gap` px away, so it never covers the
 * points under the pointer and never leaves the window
 */
export const tipBeside = (x: number, width: number, gap = 12): { left: number } | { right: number } =>
  x < width / 2 ? { left: Math.round(x + gap) } : { right: Math.round(width - x + gap) };
