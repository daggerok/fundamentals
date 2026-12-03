/// <reference lib="esnext" />
// Whether the Stocks app has a company (app/stocks.ts): one HEAD request of its file on the public Stocks site per
// ticker shown, read only; null while unknown or when the request fails (offline), so the link stays. fundamentals' own
import { useEffect, useState } from 'react';
import { coveredBy, stocksMetaUrl } from '../app/stocks';

export function useStocksCovered(ticker: string | null | undefined): boolean | null {
  const [seen, setSeen] = useState<{ ticker: string; covered: boolean | null } | null>(null);
  useEffect(() => {
    const url = stocksMetaUrl(ticker);
    if (!url || !ticker) return undefined;
    const stop = new AbortController();
    fetch(url, { method: 'HEAD', signal: stop.signal })
      .then((r) => coveredBy(r.status))
      .catch(() => null)
      .then((covered) => {
        if (!stop.signal.aborted) setSeen({ ticker, covered });
      });
    return () => stop.abort();
  }, [ticker]);
  return seen && seen.ticker === ticker ? seen.covered : null;
}
