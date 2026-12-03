/// <reference lib="esnext" />
// Where a sideways scrolling box stands when it shows its right end: the statement tables open there, with the newest
// periods in view (UI review U15); the columns stay oldest first. Used by ui/TableBox.tsx
export const endScrollLeft = (scrollWidth: number, clientWidth: number): number => Math.max(0, Math.round(scrollWidth - clientWidth));
