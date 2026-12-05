/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// A failed search keeps the company on screen and Retry asks for what failed again (UI review U8, U9); on a local host
// the proxy command shows once (U10), drawn on happy-dom
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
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
// the last company goes to IndexedDB in a browser (app/cache.ts); happy-dom has none, so these tests keep it in memory
let memory: Map<string, string> = new Map();
beforeEach(async () => {
  (await kit()).removeAppKeys();
  const cache = await import('./app/cache');
  const store = cache.memoryCache();
  memory = store.m;
  cache.setCacheBackend(store);
});
afterAll(async () => (await import('./app/cache')).setCacheBackend());
const cachedTicker = () => JSON.parse(memory.get('last') || 'null')?.company?.ticker;

const banner = () => document.querySelector('[role="alert"]');
const retryButton = () => Array.from(banner()?.querySelectorAll('button') ?? []).find((b) => b.textContent === 'Retry') ?? null;
const sectionTitles = () => Array.from(document.querySelectorAll('[data-card^="section."] h2')).map((h) => h.textContent);
const count = (calls: string[], end: string) => calls.filter((u) => u.endsWith(end)).length;

test('a company that fails to load leaves the loaded one on screen and saved; Retry asks for the failed one again', async () => {
  const { byLabel, loadSaved, press, renderApp, savePrefs, settle, stubFetch, typeTicker, until } = await kit();
  const calls = stubFetch();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  const aapl = sectionTitles();
  expect(aapl.length).toBe(4);
  // GM has no file in the static cache and no proxy runs
  await typeTicker('GM');
  await press(byLabel('Load company data'));
  await until(() => !!banner(), 'the error banner');
  expect(sectionTitles()).toEqual(aapl);
  expect(document.body.textContent).toContain('Total Assets');
  await settle();
  expect(cachedTicker()).toBe('AAPL');
  // the facts never go to the localStorage every app of the origin shares
  expect(Object.keys(localStorage).filter((k) => k.includes('cache'))).toEqual([]);
  expect(count(calls, '/data/fundamentals/GM.json')).toBe(1);
  const lists = count(calls, '/data/fundamentals/company_tickers.json');
  // Retry: GM again, not the ticker list
  await press(retryButton());
  await until(() => count(calls, '/data/fundamentals/GM.json') === 2, 'the second GM request');
  await until(() => !!banner(), 'the error banner again');
  expect(count(calls, '/data/fundamentals/company_tickers.json')).toBe(lists);
  expect(sectionTitles()).toEqual(aapl);
});

test('Retry after a failed search that then works shows the new company and no banner', async () => {
  const { byLabel, loadSaved, press, renderApp, savePrefs, stubFetch, typeTicker, until } = await kit();
  let jpmUp = false;
  // JPM is "missing" from the cache on the first try, back on the second
  stubFetch((url) => (url.endsWith('/JPM.json') && !jpmUp ? new Response('not found', { status: 404 }) : null));
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  const aapl = document.body.textContent;
  await typeTicker('JPM');
  await press(byLabel('Load company data'));
  await until(() => !!banner(), 'the error banner');
  jpmUp = true;
  await press(retryButton());
  await until(() => !banner() && cachedTicker() === 'JPM', 'JPM loaded');
  expect(document.body.textContent).not.toBe(aapl);
});

test('when the ticker list failed, Retry asks for the list again', async () => {
  const { renderApp, press, stubFetch, until } = await kit();
  let listUp = false;
  const calls = stubFetch((url) => (url.endsWith('/data/fundamentals/company_tickers.json') && !listUp ? new Response('down', { status: 503 }) : null));
  unmount = (await renderApp()).unmount;
  await until(() => !!banner(), 'the error banner');
  listUp = true;
  await press(retryButton());
  await until(() => count(calls, '/data/fundamentals/company_tickers.json') === 2 && !banner(), 'the ticker list');
  expect((document.querySelector('input[type="text"]') as HTMLInputElement).disabled).toBe(false);
});

test('on a local host a ticker list that needs the proxy shows the one proxy command, the probe lines stay in Debug', async () => {
  const { renderApp, stubFetch, until } = await kit();
  const { PROXY_COMMAND } = await import('./app/sec-client');
  stubFetch((url) => (url.endsWith('/data/fundamentals/company_tickers.json') ? new Response('down', { status: 503 }) : null));
  unmount = (await renderApp()).unmount;
  await until(() => !!banner(), 'the error banner');
  expect(banner()!.querySelector('[data-load-error]')!.getAttribute('data-load-error')).toBe('proxy-down');
  // the closed Settings panel holds one too, inert: on screen there is one
  const help = Array.from(document.querySelectorAll('[data-proxy-help]')).filter((el) => !el.closest('[inert]'));
  expect(help.length).toBe(1);
  expect(help[0]!.querySelector('pre')!.textContent).toBe(PROXY_COMMAND);
  expect(banner()!.textContent).not.toContain('localhost:');
});

test('a slow earlier search never overwrites a later one: its answer is dropped and the loading ends with the later', async () => {
  const { byLabel, key, press, renderApp, savePrefs, settle, stubFetch, typeTicker, until } = await kit();
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const jpm = readFileSync(join(__dirname, '..', 'data', 'fundamentals', 'JPM.json'), 'utf8');
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => (release = r));
  // JPM answers only when the test lets it, after AAPL is on screen
  stubFetch((url) => (url.endsWith('/JPM.json') ? (gate.then(() => new Response(jpm, { status: 200 })) as unknown as Response) : null));
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  const company = () => document.querySelector('[data-company-header] h2')?.textContent ?? '';
  await typeTicker('JPM');
  await press(byLabel('Load company data'));
  // the load button waits while JPM loads; Enter in the field searches at once
  await typeTicker('AAPL');
  await key('Enter', document.querySelector('input[role="combobox"]')!);
  await until(() => company().startsWith('Apple') && !byLabel('Load company data')!.hasAttribute('disabled'), 'AAPL on screen');
  // inside act, so whatever the late answer would draw is drawn now
  const { act } = await import('react');
  await act(async () => {
    release();
    await new Promise((r) => setTimeout(r, 0));
  });
  await settle(5);
  expect(company()).toStartWith('Apple');
  expect(byLabel('Load company data')!.hasAttribute('disabled')).toBe(false);
  expect(document.querySelector('[role="alert"]')).toBeNull();
  expect(cachedTicker()).toBe('AAPL');
  expect((document.querySelector('input[type="text"]') as HTMLInputElement).value).toBe('AAPL');
}, 20000);
