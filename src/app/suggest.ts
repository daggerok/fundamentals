/// <reference lib="esnext" />
// The ticker field's suggestions (moved out of main.tsx, UI review U34 step 1): the companies of the SEC ticker list
// that match what was typed, the active one moved by the arrow keys, and the company of a symbol. Pure, no React

/** one entry of company_tickers.json */
export type TickerEntry = { ticker: string; title: string; cik_str: number };
/** company_tickers.json: entries keyed "0", "1", ... */
export type TickerList = Record<string, TickerEntry>;

/** how many suggestions the list shows */
export const MAX_SUGGESTIONS = 12;

/** the companies whose ticker starts with, or whose name holds, the typed text (case ignored); none for an empty text */
export function suggestions(tickers: TickerList | null | undefined, typed: string): TickerEntry[] {
  if (!tickers || !typed.trim()) return [];
  const q = typed.trim().toUpperCase();
  return (Object.values(tickers) as any[])
    .filter((c) => c.ticker?.startsWith(q) || c.title?.toUpperCase().includes(q))
    .slice(0, MAX_SUGGESTIONS);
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
