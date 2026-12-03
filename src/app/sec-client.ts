/// <reference lib="esnext" />
// Talking to SEC through the local proxies (fundamentals' own code): the one command that starts them and the probe
// that tries the candidate proxy bases in turn; and the published cache of this site (data/fundamentals), read the way
// options-desk reads its static files
import { hasUsableFacts, normalizeFacts, staticDataUrl } from '../data-utils';

/** the one supported way to start both SEC proxies (package.json serve:proxy), drawn only by ui/ProxyHelp.tsx */
export const PROXY_COMMAND = 'bun install -E && bun serve:proxy';

/** the proxy bases Settings starts with (package.json serve:proxy:www and serve:proxy:data) */
export const DEFAULT_WWW_PROXY = 'http://localhost:8011/proxy';
export const DEFAULT_DATA_PROXY = 'http://localhost:8012/proxy';

/** the other local bases a probe tries after the configured one (the www relay, the data relay, a unified proxy) */
export const WWW_CANDIDATES = [8011, 8010, 8080, 3000, 8012].map((p) => `http://localhost:${p}/proxy`);
export const DATA_CANDIDATES = [8012, 8010, 8080, 3000, 8011].map((p) => `http://localhost:${p}/proxy`);
export const UNIFIED = ['http://localhost:8012', 'http://localhost:8010'];

/**
 * The company on screen: `source` says where its facts came from, `updated` when (the cache file's fetch time, or the
 * time of a LIVE load); both are missing in a company saved before they existed
 */
export type Company = {
  ticker: string;
  title: string;
  cik: string;
  source?: 'cache' | 'live';
  updated?: string;
  /** the SIC code and its description from the company's SEC record (the cache wrapper; none in LIVE mode) */
  sic?: string;
  sicDescription?: string;
};

/** every proxy base answered with an error or did not answer: the lines go to Debug, the statuses classify the failure */
export class ProbeFailed extends Error {
  constructor(readonly lines: string[], readonly statuses: number[]) {
    super('Proxy not reachable:\n' + lines.join('\n'));
    this.name = 'ProbeFailed';
  }
}

/** the first candidate base that answers `path` with 2xx; ProbeFailed with what each one said otherwise */
export async function probe(cands: string[], path: string): Promise<{ base: string; res: Response }> {
  const lines: string[] = [];
  const statuses: number[] = [];
  for (const b of cands) {
    try {
      const r = await fetch(b + path);
      if (r.ok) return { base: b, res: r };
      lines.push(`${b}${path} -> ${r.status}`);
      statuses.push(r.status);
    } catch (x: unknown) {
      lines.push(`${b}${path} -> ${x instanceof Error ? x.message : String(x)}`);
    }
  }
  throw new ProbeFailed(lines, statuses);
}

/** options-desk-style static file: data/{TICKER}.json → { symbol, cik, title, facts } */
export async function loadStaticFacts(sym: string, baseUri: string = document.baseURI): Promise<{
  facts: any;
  company: Company;
} | null> {
  const url = staticDataUrl(`${sym}.json`, baseUri);
  try {
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    const ct = r.headers.get('content-type') || '';
    // SPA hosts sometimes return index.html for missing files
    if (ct.includes('text/html')) return null;
    const doc = await r.json();
    const facts = normalizeFacts(doc.facts || doc);
    if (!hasUsableFacts(facts)) return null;
    const ticker = String(doc.ticker || doc.symbol || sym).toUpperCase();
    const cik = String(doc.cik || '').padStart(10, '0');
    const title = doc.title || doc.entityName || ticker;
    // the time the fetcher wrote the file (F18: a stale cache shows its date in the company header)
    const updated = typeof doc.updated === 'string' ? doc.updated : undefined;
    // the industry of the company (F17): which statements the dashboard shows
    const industry = {
      ...(typeof doc.sic === 'string' && doc.sic ? { sic: doc.sic } : {}),
      ...(typeof doc.sicDescription === 'string' && doc.sicDescription ? { sicDescription: doc.sicDescription } : {}),
    };
    return { facts, company: { ticker, title, cik, source: 'cache', ...(updated ? { updated } : {}), ...industry } };
  } catch {
    return null;
  }
}

/** the list of the published cache (data/fundamentals/index.json); not read by the App yet (UI review U11) */
export async function loadStaticManifest(baseUri: string = document.baseURI): Promise<{
  /** Ticker symbols present in the static cache (list; legacy map keys also accepted). */
  files: string[];
  names: Record<string, string>;
  count: number;
} | null> {
  try {
    const r = await fetch(staticDataUrl('index.json', baseUri), {
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) return null;
    const doc = await r.json();
    const rawFiles = doc?.files;
    const files = Array.isArray(rawFiles)
      ? rawFiles.map((x: unknown) => String(x)).filter(Boolean)
      : rawFiles && typeof rawFiles === 'object'
        ? Object.keys(rawFiles)
        : [];
    return {
      files,
      names: doc.names || {},
      count: typeof doc.count === 'number' ? doc.count : files.length,
    };
  } catch {
    return null;
  }
}
