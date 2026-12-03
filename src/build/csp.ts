/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Content-Security-Policy of the built page: scripts only from the page itself plus the one inline theme script, allowed
// by its sha256. connect-src stays open for https and the local proxies: LIVE mode asks SEC through a proxy whose URL the
// visitor types in Settings (the local relays on localhost:8011 and 8012, a Cloudflare worker, any https host).
// Added at build time, not in src/index.html: the dev server injects its own hot-reload scripts
// copied from accounts src/build/csp.ts, pattern theme-toggle (no Google or TradingView hosts here)
import { createHash } from 'node:crypto';

/** the Stocks app, in the window of the company header (app/stocks.ts STOCKS_URL) */
export const STOCKS_FRAME = 'https://daggerok.github.io/Stocks/';

export const CONNECT = ["'self'", 'http://localhost:*', 'http://127.0.0.1:*', 'https:'];

export function inlineScriptHashes(html: string): string[] {
  const out: string[] = [];
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push(`'sha256-${createHash('sha256').update(m[1]!, 'utf8').digest('base64')}'`);
  return out;
}

export function cspFor(html: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' ${inlineScriptHashes(html).join(' ')}`,
    // Inter from Google Fonts (index.html), like accounts
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data:",
    `connect-src ${CONNECT.join(' ')}`,
    // the window of the Stocks app over the company header (ui/StocksLink.tsx): its own origin on Pages, a frame elsewhere
    `frame-src 'self' ${STOCKS_FRAME}`,
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');
}

export function withCsp(html: string): string {
  const meta = `<meta http-equiv="Content-Security-Policy" content="${cspFor(html)}" />`;
  const out = html.replace(/<meta charset=["']?utf-8["']?\s*\/?>/i, (m) => `${m}\n    ${meta}`);
  // a page without its policy must not ship (accounts review 2026-11-22: a rewritten charset tag skipped it silently)
  if (out === html) throw new Error('CSP: no <meta charset="utf-8"> in the built page, the policy could not be added');
  return out;
}
