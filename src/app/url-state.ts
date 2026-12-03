/// <reference lib="esnext" />
// The company, the period and the view in the address (UI review U6): `?t=JPM&p=Q&v=T`, so a page can be bookmarked or
// sent, and Back returns to the company before. Read before the saved choices on load; a new company adds a history
// entry (pushState), a switch of the period or the view replaces the current one (replaceState). Other parameters of
// the address stay. Compare mode (U24) adds the companies compared: `&c=AAPL,MSFT` (app/compare.ts). fundamentals' own
// (accounts keeps no state in the address)
import { parseCompare } from './compare';
import type { Mode, View } from './prefs';

export type UrlState = { ticker?: string; mode?: Mode; view?: View; compare?: string[] };

/** a ticker as SEC writes them: letters and digits, a dot or a dash inside (BRK.B, BF-B) */
const TICKER = /^[A-Z0-9](?:[A-Z0-9.-]{0,9})$/;
const MODES: readonly string[] = ['Y', 'Q', 'I'];

/** what the address says; a junk value is left out, so the saved choice fills it */
export function readUrlState(search: string): UrlState {
  const q = new URLSearchParams(search);
  const out: UrlState = {};
  const ticker = (q.get('t') ?? '').trim().toUpperCase();
  if (TICKER.test(ticker)) out.ticker = ticker;
  const mode = (q.get('p') ?? '').toUpperCase();
  if (MODES.includes(mode)) out.mode = mode as Mode;
  const view = (q.get('v') ?? '').toUpperCase();
  if (view === 'T' || view === 'C') out.view = view;
  const compare = parseCompare(q.get('c'));
  if (compare.length) out.compare = compare;
  return out;
}

/** the address for a state: its path and hash kept, t, p, v and c set (or removed when not given), other parameters kept */
export function urlFor(state: UrlState, loc: { pathname: string; search: string; hash: string }): string {
  const q = new URLSearchParams(loc.search);
  // always t, p, v, c in this order after the other parameters, so one state has one address
  ['t', 'p', 'v', 'c'].forEach((k) => q.delete(k));
  const add = (k: string, v: string | undefined) => v && q.append(k, v);
  add('t', state.ticker);
  add('p', state.mode);
  add('v', state.view);
  // the companies as they are, comma separated (URLSearchParams would write the commas as %2C); tickers need no escape
  const list = parseCompare((state.compare ?? []).join(','));
  const s = [q.toString(), list.length ? `c=${list.join(',')}` : ''].filter(Boolean).join('&');
  return `${loc.pathname}${s ? `?${s}` : ''}${loc.hash}`;
}

type Hist = Pick<History, 'pushState' | 'replaceState'>;
type Loc = { pathname: string; search: string; hash: string };

/** writes the state into the address: `push` for a new company, `replace` for a switch; nothing when it already says so */
export function writeUrlState(state: UrlState, how: 'push' | 'replace', hist: Hist = history, loc: Loc = location): void {
  const next = urlFor(state, loc);
  if (next === `${loc.pathname}${loc.search}${loc.hash}`) return;
  try {
    if (how === 'push') hist.pushState(null, '', next);
    else hist.replaceState(null, '', next);
  } catch {
    // a sandboxed frame may refuse: the page works without its address
  }
}

/** the address without t, p and v: a reset starts from the defaults, not from the old link */
export function clearUrlState(hist: Hist = history, loc: Loc = location): void {
  writeUrlState({}, 'replace', hist, loc);
}

/** a reset's reload: the address cleared first, then the page loaded again */
export function reloadClean(): void {
  clearUrlState();
  location.reload();
}
