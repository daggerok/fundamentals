/// <reference lib="esnext" />
// The ticker field's suggestions (moved out of main.tsx, UI review U34 step 1): the companies of the SEC ticker list
// that match what was typed, the active one moved by the arrow keys, and the company of a symbol. Pure, no React

/** one entry of company_tickers.json */
export type TickerEntry = { ticker: string; title: string; cik_str: number };
/** company_tickers.json: entries keyed "0", "1", ... */
export type TickerList = Record<string, TickerEntry>;

/** how many suggestions the list shows */
export const MAX_SUGGESTIONS = 12;

/** how well an entry matches the typed text (upper case): 0 the exact ticker, 1 a ticker that starts with it, 2 a name
 * that holds it, -1 no match. Typing "MS" puts MS first, then MSFT, MSI, then the names with "MS" in them */
export function matchRank(c: TickerEntry, q: string): number {
  if (c.ticker === q) return 0;
  if (c.ticker?.startsWith(q)) return 1;
  if (c.title?.toUpperCase().includes(q)) return 2;
  return -1;
}

/** the companies whose ticker is or starts with the typed text, or whose name holds it (case ignored): the exact ticker
 * first, then the ticker prefixes, then the names, each kind in list order; none for an empty text */
export function suggestions(tickers: TickerList | null | undefined, typed: string): TickerEntry[] {
  if (!tickers || !typed.trim()) return [];
  const q = typed.trim().toUpperCase();
  const kinds: TickerEntry[][] = [[], [], []];
  for (const c of Object.values(tickers) as TickerEntry[]) {
    const r = matchRank(c, q);
    if (r >= 0) kinds[r]!.push(c);
  }
  return kinds.flat().slice(0, MAX_SUGGESTIONS);
}

/** the active suggestion after an arrow key: down stops at the last, up at the first; -1 means none is active */
export function stepIndex(index: number, key: 'ArrowDown' | 'ArrowUp', count: number): number {
  return key === 'ArrowDown' ? Math.min(index + 1, count - 1) : Math.max(index - 1, 0);
}

/** the entry of an exact ticker symbol (upper case), if the list has it */
export function findTicker(tickers: TickerList | null | undefined, sym: string): TickerEntry | undefined {
  if (!tickers) return undefined;
  return (Object.values(tickers) as any[]).find((c) => c.ticker === sym);
}
