/// <reference lib="esnext" />
// How tall a statement table box may get (UI review U16): its card must fit what the page shows between the navbar and the footer, with
// one gutter above it, so the period row sticky at the box's top stays in view while the rows scroll. The rest of the
// card (its head, which wraps to two lines on a phone, its padding and border, the "No data" line under the table) is
// measured, not guessed: a fixed 7 rem left the phone Balance Sheet card 18 to 78 px taller than what was in view.
// Before the first measure, and in the big view of ⤢ (outside the main part), the 7 rem rule stands. Pure;
// ui/TableBox.tsx measures

/** the rule before a measure and in the big view: the height in view (or the window) less 7 rem, never under 16 rem */
export const BOX_MAX = 'max(16rem, calc(var(--main-h, 100dvh) - 7rem))';

/**
 * the max-height of a table box whose card has `rest` px besides the box, under a gutter of `gutter` px, as CSS over the
 * height in view between the navbar and the footer (`--main-h`, ui/useViewHeight.ts); never under 16 rem, so a short window still shows rows
 */
export function boxMax(rest: number | null, gutter: number): string {
  if (rest === null || !Number.isFinite(rest) || rest < 0) return BOX_MAX;
  return `max(16rem, calc(var(--main-h, 100dvh) - ${Math.ceil(rest + Math.max(0, gutter || 0))}px))`;
}
