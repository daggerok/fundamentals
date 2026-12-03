/// <reference lib="esnext" />
// Where the facts come from by default (moved out of main.tsx, UI review U34 step 1): a hosted page reads the published
// cache, a local dev page asks SEC through the local proxies. Pure: it takes the page location, so tests pass any
import type { DataSource } from './prefs';

export type PageLocation = { hostname: string; pathname: string };

/** a page of the published site (GitHub Pages or any other host), not a local dev server */
export function isGitHubPagesHost(loc: PageLocation): boolean {
  try {
    const h = loc.hostname;
    const p = loc.pathname;
    if (h.endsWith('github.io')) return true;
    if (p.includes('/fundamentals')) return true;
    // localhost / dev → live (proxy), everything else hosted → cache
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h.endsWith('.local')
    )
      return false;
    return true;
  } catch {
    return true;
  }
}

/** GitHub Pages → cache (static data/*.json), local dev → live (proxy) */
export function defaultDataSource(loc: PageLocation): DataSource {
  return isGitHubPagesHost(loc) ? 'cache' : 'live';
}
