/// <reference lib="esnext" />
// Scores and valuation of a company live in the Stocks app (owner decision 2026-12-03: link to Stocks for Piotroski,
// Altman, ROIC, DCF and multiples, no shared code): the company header opens its ticker page in the Stocks tab of the
// investments site (#stocks/ticker=<T>, the shell hands it to Stocks), or the Stocks app itself in a window over the page
// (?embed=1&theme=&lang=#ticker=<T>: only the ticker page, in this page's theme and language). A class share has a dash
// in Stocks as in SEC (BRK-B); a slash or a dot becomes one. Stocks covers the U.S. exchange-listed companies: a ticker
// it has answers its companies/<T>/meta.json, one it has not answers 404 (an OTC name), so the header hides the link then
// copied from accounts src/viewer/app/fundamentals.ts (fundamentalsUrl, fundamentalsFrame), pattern copy-sibling-app-behavior;
// the coverage check is fundamentals' own (accounts links only stocks it holds)

export const INVESTMENTS_URL = 'https://daggerok.github.io/investments/';
export const STOCKS_URL = 'https://daggerok.github.io/Stocks/';

/** the ticker as Stocks writes it (BRK/B and BRK.B -> BRK-B), URL-encoded; '' for none */
export function stocksTicker(symbol: string | null | undefined): string {
  const s = (symbol ?? '').trim().replace(/\*+$/, '').toUpperCase();
  return s ? encodeURIComponent(s.replace(/[/.]/g, '-')) : '';
}

/** the ticker page of a company on the investments site, or null (no ticker) */
export function stocksUrl(symbol: string | null | undefined): string | null {
  const t = stocksTicker(symbol);
  return t ? `${INVESTMENTS_URL}#stocks/ticker=${t}` : null;
}

/** the same page as the Stocks app's embed mode, for the window over the page, in this page's theme and language */
export function stocksFrame(symbol: string | null | undefined, dark = false, language: 'en' | 'ru' = 'en'): string | null {
  const t = stocksTicker(symbol);
  return t ? `${STOCKS_URL}?embed=1&theme=${dark ? 'dark' : 'light'}&lang=${language}#ticker=${t}` : null;
}

/** the file Stocks keeps for a company it covers (asked with HEAD: no body comes) */
export function stocksMetaUrl(symbol: string | null | undefined): string | null {
  const t = stocksTicker(symbol);
  return t ? `${STOCKS_URL}api/stocks/companies/${t}/meta.json` : null;
}

/** whether Stocks has the company, from the status of its file: 404 no, 2xx yes, anything else (offline, an error) unknown */
export function coveredBy(status: number | null): boolean | null {
  if (status === 404) return false;
  if (status !== null && status >= 200 && status < 300) return true;
  return null;
}
