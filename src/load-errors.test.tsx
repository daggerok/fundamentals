/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The hosted page (GitHub Pages) in CACHE mode: a company missing from the published cache is said so in words, with a
// link to SEC EDGAR, and nothing asks localhost (UI review U10), drawn on happy-dom
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'https://daggerok.github.io/fundamentals/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});
beforeEach(async () => (await kit()).removeAppKeys());

const banner = () => document.querySelector('[role="alert"]');
const kind = () => banner()?.querySelector('[data-load-error]')?.getAttribute('data-load-error') ?? null;
const local = (calls: string[]) => calls.filter((u) => /\/\/(localhost|127\.0\.0\.1)[:/]/.test(u));

async function loadThen(sym: string) {
  const { byLabel, loadSaved, press, renderApp, savePrefs, stubFetch, typeTicker, until } = await kit();
  const calls = stubFetch();
  // the hosted page defaults to CACHE: nothing saved but the ticker
  savePrefs({ ticker: 'AAPL', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  await typeTicker(sym);
  await press(byLabel('Load company data'));
  await until(() => !!banner(), 'the error banner');
  return calls;
}

test('a company missing from the published cache: plain words, a link to SEC EDGAR, no localhost request, no dev command', async () => {
  const calls = await loadThen('GM');
  expect(kind()).toBe('not-cached');
  expect(banner()!.textContent).toContain('GM is not in the published cache of this site.');
  expect(banner()!.querySelector('a')!.getAttribute('href')).toBe('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1467858');
  expect(banner()!.textContent).not.toContain('localhost');
  expect(local(calls)).toEqual([]);
  expect(document.querySelectorAll('[data-proxy-help]').length).toBe(0);
  // the company on screen stays
  expect(document.querySelectorAll('[data-card^="section."] h2').length).toBe(4);
});

test('a ticker SEC does not know says so', async () => {
  const calls = await loadThen('ZZZZQ');
  expect(kind()).toBe('unknown-ticker');
  expect(banner()!.textContent).toContain('ZZZZQ is not in the SEC list of companies.');
  expect(local(calls)).toEqual([]);
});

test('a proxy URL set by the visitor is asked in CACHE mode too, and its failure says the proxy is not reachable', async () => {
  localStorage.setItem('fundamentals.proxy-data', 'https://proxy.example.test/proxy');
  const calls = await loadThen('GM');
  expect(calls.some((u) => u.startsWith('https://proxy.example.test/proxy/api/xbrl/companyfacts/CIK0001467858.json'))).toBe(true);
  expect(kind()).toBe('proxy-down');
  // still no dev command on a hosted page
  expect(document.querySelectorAll('[data-proxy-help]').length).toBe(0);
});
