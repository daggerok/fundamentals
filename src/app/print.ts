/// <reference lib="esnext" />
// The print view of a statement table (UI review step 3: a print view): a page across holds the row names and about
// twelve period columns at the print size, so the newest twelve are printed and the older ones are left to the screen
// and the CSV export; the table says so under itself on paper. Pure; ui/MetricTable.tsx marks the older columns and
// index.css hides them in print

/** the period columns a printed page holds next to the row names (A4 or Letter across, 7.5 pt) */
export const PRINT_COLUMNS = 12;

/** the index of the first printed column of `count` (oldest first): 0 when all of them fit */
export const printFrom = (count: number, max = PRINT_COLUMNS): number => Math.max(0, count - Math.max(1, max));
