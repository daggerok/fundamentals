/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Test kit of the render tests (happy-dom, the accounts way: each test file registers its own window and imports React
// after that): the whole App drawn on a fake page, the static cache files served from data/fundamentals, the local
// proxies refused as when they are not running. Only for tests, Parcel never bundles it
import * as React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const DATA = join(__dirname, '..', 'data', 'fundamentals');

/** every storage key of the app (fundamentals*, and the earlier sec-* names); tests remove them one by one, never clear() (rules/shared-origin-storage.md) */
export const appKeys = (): string[] => Object.keys(localStorage).filter((k) => k.startsWith('fundamentals') || k.startsWith('sec-'));
export function removeAppKeys(): void {
  appKeys().forEach((k) => localStorage.removeItem(k));
}

/** saved choices before the App is drawn, the shape the App stores itself (app/prefs.ts, fundamentals.prefs) */
export function savePrefs(prefs: Record<string, unknown>): void {
  localStorage.setItem('fundamentals.prefs', JSON.stringify(prefs));
}
export function readPrefs(): Record<string, unknown> {
  return JSON.parse(localStorage.getItem('fundamentals.prefs') || '{}');
}

/** a reply of the stub for a URL, or null for the default: static files served, everything else refused */
export type Route = (url: string) => Response | null;

/** replaces fetch: ./data/fundamentals/* from the repo (404 when missing), any other URL fails like a stopped proxy; returns the list of requested URLs */
export function stubFetch(route?: Route): string[] {
  const calls: string[] = [];
  const fake = async (input: URL | RequestInfo): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push(url);
    const own = route?.(url);
    if (own) return own;
    const file = url.match(/\/data\/fundamentals\/([^/?#]+)$/);
    if (file) {
      try {
        const body = readFileSync(join(DATA, decodeURIComponent(file[1]!)), 'utf8');
        return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
      } catch {
        return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
      }
    }
    throw new TypeError('Failed to fetch');
  };
  globalThis.fetch = fake as unknown as typeof fetch;
  return calls;
}

/** lets the pending fetches, timers and React updates run */
export async function settle(rounds = 3): Promise<void> {
  const { act } = await import('react');
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

/** settles until `check` holds; fails with `what` after `ms` */
export async function until(check: () => boolean, what: string, ms = 5000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await settle(1);
  }
}

export async function press(el: Element | null): Promise<void> {
  if (!el) throw new Error('nothing to press');
  const { act } = await import('react');
  await act(async () => {
    (el as HTMLElement).click();
  });
}

export async function key(k: string, target: EventTarget = document): Promise<void> {
  const { act } = await import('react');
  await act(async () => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  });
}

/** types into the ticker field the way a person does (React sees an input event) */
export async function typeTicker(sym: string): Promise<void> {
  const { act } = await import('react');
  const input = document.querySelector<HTMLInputElement>('input[type="text"]');
  if (!input) throw new Error('no ticker field');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, sym);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export const byLabel = (label: string): HTMLElement | null => document.querySelector<HTMLElement>(`[aria-label="${label}"]`);

/**
 * draws the App into a fresh #root after the ticker list arrived; `unmount` takes it away again. `url`: the address the
 * page opens at (app/url-state.ts), the bare path by default, so the address an earlier test left behind is gone
 */
export async function renderApp(opts: { url?: string } = {}): Promise<{ unmount: () => Promise<void> }> {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  history.replaceState(null, '', opts.url ?? '/');
  document.body.innerHTML = '';
  const { App } = await import('./ui/App');
  // bun test keeps one module registry for every file: the language store was read when the first test imported it, so
  // a fresh start reads the stored language again, as a page load does
  (await import('./app/i18n')).reloadLang();
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(<App />));
  await until(() => !byLabel('Load company data')?.hasAttribute('disabled') || !!document.querySelector('[role="alert"]'), 'the ticker list');
  return { unmount: () => act(async () => root.unmount()) };
}

/** types nothing: the field already holds the saved ticker; presses the load button and waits for the sections */
export async function loadSaved(): Promise<void> {
  await press(byLabel('Load company data'));
  await until(() => document.querySelectorAll('[data-card] h2').length > 0, 'the sections of the company');
}
