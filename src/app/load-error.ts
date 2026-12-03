/// <reference lib="esnext" />
// Why a load failed, in words a visitor can act on (UI review U10, fundamentals' own code): the raw probe lines go to
// Debug, the Banner says one of these kinds. And when the page may ask the local proxies at all

export type LoadErrorKind =
  | 'unknown-ticker' // not in the SEC list of companies
  | 'not-cached' // a hosted page in CACHE mode: no file of this company in the published cache
  | 'proxy-down' // no proxy answered
  | 'sec-refused' // a proxy answered 403 or 429 for SEC
  | 'no-facts' // SEC answered, but with no usable financial data
  | 'no-list' // the ticker list itself could not be loaded
  | 'other';

export type LoadAttempt = {
  /** the ticker list was the thing loaded, not a company */
  list?: boolean;
  /** the ticker is in the SEC list (or a cached file named it) */
  listed: boolean;
  /** the static cache had no file for it */
  cacheMiss: boolean;
  /** the local proxies were asked */
  probed: boolean;
  /** HTTP statuses the proxies answered with (empty when none answered) */
  statuses: number[];
  /** a proxy answered, but the company has no usable facts */
  empty?: boolean;
};

/** a failed load as the App keeps it: the kind for the Banner's words, the raw message for Debug */
export type LoadFailure = {
  kind: LoadErrorKind;
  /** the ticker asked for; null when the ticker list failed */
  sym: string | null;
  cik: string | null;
  cacheMiss: boolean;
  detail: string;
};

export function loadErrorKind(a: LoadAttempt): LoadErrorKind {
  if (a.probed) {
    if (a.statuses.some((s) => s === 403 || s === 429)) return 'sec-refused';
    if (a.statuses.length) return a.list ? 'other' : 'no-facts';
    return 'proxy-down';
  }
  if (a.empty) return 'no-facts';
  if (a.list) return 'no-list';
  if (!a.listed) return 'unknown-ticker';
  if (a.cacheMiss) return 'not-cached';
  return 'other';
}

/** the machine itself: a dev server or a preview, where the local proxies can run */
export function isLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '::1' || h.endsWith('.local') || h.endsWith('.localhost');
}

/**
 * May the page ask the local SEC proxies? Always in LIVE mode (the visitor chose it) and on a local host; a hosted page
 * in CACHE mode only when the visitor set a proxy URL of their own, else a company missing from the published cache
 * would end in a list of localhost errors and a dev command (U10)
 */
export function shouldProbeLocal(hostname: string, source: 'cache' | 'live', proxyUrlSet: boolean): boolean {
  return source === 'live' || isLocalHost(hostname) || proxyUrlSet;
}

/** the SEC EDGAR filing index of a company, for a company that is not in the published cache */
export const edgarUrl = (cik: string): string =>
  `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${encodeURIComponent(cik.replace(/^0+/, '') || '0')}`;
