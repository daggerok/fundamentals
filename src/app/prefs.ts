/// <reference lib="esnext" />
// The choices of the dashboard (moved out of main.tsx, UI review U34 step 1): the period mode, the view and the data source

/** Y annual, Q quarterly (with a TTM column), I interim periods of a 6-K filer */
export type Mode = 'Y' | 'Q' | 'I';
/** T tables, C charts */
export type View = 'T' | 'C';
/** CACHE = same-origin ./data/fundamentals/{TICKER}.json (GitHub Pages); LIVE = SEC via proxy */
export type DataSource = 'cache' | 'live';
