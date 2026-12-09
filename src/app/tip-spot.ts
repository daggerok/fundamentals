/// <reference lib="esnext" />
// Where a tooltip with several lines opens (copied from accounts src/viewer/app/tip-spot.ts, pattern in-app-guide): drawn
// over the page at its anchor, on the side with more room (over it or under it), kept 8 px inside the window, and no
// taller than that room (it scrolls inside)
const EDGE = 8;
const GAP = 4;

export type TipSpot = { left: number; maxHeight: number; top?: number; bottom?: number };

export function tipSpot({ anchor, width, view }: { anchor: { left: number; top: number; bottom: number }; width: number; view: { width: number; height: number } }): TipSpot {
  const left = Math.round(Math.max(EDGE, Math.min(anchor.left, view.width - width - EDGE)));
  const over = anchor.top - GAP - EDGE;
  const under = view.height - anchor.bottom - GAP - EDGE;
  // `bottom` is measured from the window's bottom edge, so a tooltip over the anchor grows up from it
  return over >= under ? { left, bottom: Math.round(view.height - anchor.top + GAP), maxHeight: Math.round(Math.max(0, over)) } : { left, top: Math.round(anchor.bottom + GAP), maxHeight: Math.round(Math.max(0, under)) };
}
