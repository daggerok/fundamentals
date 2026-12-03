/// <reference lib="esnext" />
// The facts of one company of Compare mode (UI review U24), the way the navbar search gets them, cut to what a
// comparison needs: the company already on screen as it is; in CACHE mode the published file, and on a local host (or
// with a proxy URL of one's own) the SEC proxy after a miss; in LIVE mode the SEC proxy by the CIK of the ticker list.
// A failure is one of four kinds, said by the company's chip (ui/CompareView.tsx). The fetching is handed in, so the
// rules are tested without a network. fundamentals' own
import { hasUsableFacts, normalizeFacts } from '../data-utils';
import type { DataSource } from './prefs';
import type { Company } from './sec-client';
import { findTicker, type TickerList } from './suggest';

export type CompareFailure = 'not-cached' | 'unknown-ticker' | 'proxy-down' | 'empty';
export class CompareLoadError extends Error {
  constructor(readonly kind: CompareFailure, readonly sym: string) {
    super(`${sym}: ${kind}`);
    this.name = 'CompareLoadError';
  }
}

export type CompareLoaded = { facts: unknown; company: Company };

export type CompareDeps = {
  dataSource: DataSource;
  /** the proxies may be asked (a local host, or a proxy URL of one's own): app/load-error.ts shouldProbeLocal */
  probeLocal: boolean;
  /** the company on screen and its facts: compared without a second load */
  shown: CompareLoaded | null;
  /** the SEC ticker list (the CIK of a LIVE load), null before it arrived */
  tickers: TickerList | null;
  /** the published file of a ticker, null when it is not there (app/sec-client.ts loadStaticFacts) */
  loadStatic: (sym: string) => Promise<CompareLoaded | null>;
  /** the raw companyfacts of a CIK through the proxy; throws when no proxy answers */
  loadLive: (cik: string) => Promise<unknown>;
};

export async function loadCompareCompany(sym: string, d: CompareDeps): Promise<CompareLoaded> {
  if (d.shown && d.shown.company.ticker === sym) return d.shown;
  if (d.dataSource === 'cache') {
    const file = await d.loadStatic(sym);
    if (file) return file;
    if (!d.probeLocal) throw new CompareLoadError('not-cached', sym);
  }
  const co = findTicker(d.tickers, sym);
  if (!co) throw new CompareLoadError(d.dataSource === 'cache' ? 'not-cached' : 'unknown-ticker', sym);
  const cik = String(co.cik_str).padStart(10, '0');
  let raw: unknown;
  try {
    raw = await d.loadLive(cik);
  } catch {
    throw new CompareLoadError('proxy-down', sym);
  }
  const facts = normalizeFacts(raw);
  if (!hasUsableFacts(facts)) throw new CompareLoadError('empty', sym);
  const name = (raw as { entityName?: string } | null)?.entityName;
  return { facts, company: { ticker: sym, title: co.title || name || sym, cik, source: 'live', updated: new Date().toISOString() } };
}

/** the companies of the published cache as a ticker list for the Add field (data/fundamentals/index.json) */
export function manifestTickers(files: readonly string[], names: Readonly<Record<string, string>>): TickerList {
  const out: TickerList = {};
  files.forEach((sym, i) => { out[String(i)] = { ticker: sym, title: names[sym] || sym, cik_str: 0 }; });
  return out;
}
