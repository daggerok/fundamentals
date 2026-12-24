/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The company, the period and the view in the address (UI review U6) drawn on happy-dom: a link opens what it names
// before the saved choices, a new company is a new history entry and Back returns to the one before, a switch replaces
// the entry, the cached company comes back only when the link names it
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
});
afterAll(async () => {
  (await import('./app/cache')).setCacheBackend();
  console.log = log;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
let calls: string[] = [];
beforeEach(async () => {
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  calls = stubFetch();
  const cache = await import('./app/cache');
  cache.setCacheBackend(cache.memoryCache());
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});

const company = () => document.querySelector('[data-company-header] h2')?.textContent ?? null;
const pill = (mode: string) => document.querySelector<HTMLButtonElement>(`[role="radio"][data-pill="${mode}"]`)!;
const param = (k: string) => new URLSearchParams(location.search).get(k);

test('a link opens its company, period and view without a click, before the saved choices', async () => {
  const { renderApp, savePrefs, until } = await kit();
  savePrefs({ ticker: 'AAPL', mode: 'Y', view: 'C', dataSource: 'cache' });
  unmount = (await renderApp({ url: '/?t=jpm&p=Q&v=T' })).unmount;
  await until(() => company() === 'JPMORGAN CHASE & CO', 'JPM from the link');
  expect(pill('Q').getAttribute('aria-checked')).toBe('true');
  expect(document.querySelectorAll('[data-table-box]').length).toBeGreaterThan(0);
  expect((document.querySelector('input[type="text"]') as HTMLInputElement).value).toBe('JPM');
  expect(location.search).toBe('?t=JPM&p=Q&v=T');
  expect(calls.filter((u) => u.endsWith('/AAPL.json'))).toEqual([]);
});

test('the address follows: a switch replaces the entry, a new company adds one and Back returns to the one before', async () => {
  const { byLabel, press, renderApp, savePrefs, typeTicker, until } = await kit();
  savePrefs({ dataSource: 'cache' });
  unmount = (await renderApp({ url: '/?t=AAPL&p=Y&v=T' })).unmount;
  await until(() => company() === 'Apple Inc.', 'AAPL from the link');
  const start = history.length;
  await press(pill('Q'));
  expect(param('p')).toBe('Q');
  expect(history.length).toBe(start);
  const before = `${location.pathname}${location.search}`;
  await typeTicker('JPM');
  await press(byLabel('Load company data'));
  await until(() => company() === 'JPMORGAN CHASE & CO', 'JPM');
  expect(param('t')).toBe('JPM');
  expect(history.length).toBe(start + 1);
  // a switch on JPM: its entry says Y, the AAPL entry before still says Q
  await press(pill('Y'));
  expect(location.search).toBe('?t=JPM&p=Y&v=T');
  // Back as the browser does it: the address of the entry before, then popstate (fired by hand: the Back of happy-dom
  // does not reach the page the same way in every run of the whole suite)
  const { act } = await import('react');
  await act(async () => {
    history.replaceState(null, '', before);
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
  });
  await until(() => company() === 'Apple Inc.', 'AAPL again after Back');
  // the period of that entry came back with it, and nothing was written over the history on the way (Forward stays)
  expect(location.search).toBe('?t=AAPL&p=Q&v=T');
  expect(history.length).toBe(start + 1);
  expect(pill('Q').getAttribute('aria-checked')).toBe('true');
  expect((document.querySelector('input[type="text"]') as HTMLInputElement).value).toBe('AAPL');
});

test('without a link the address takes the company on screen; the cached company comes back only when a link names it', async () => {
  const { loadSaved, renderApp, savePrefs, settle, until } = await kit();
  savePrefs({ ticker: 'AAPL', mode: 'Y', view: 'T', dataSource: 'cache' });
  unmount = (await renderApp()).unmount;
  expect(location.search).toBe('?p=Y&v=T');
  await loadSaved();
  await settle();
  expect(location.search).toBe('?t=AAPL&p=Y&v=T');
  await unmount();
  // the same company: back from the cache, then its published file is asked once
  calls.length = 0;
  unmount = (await renderApp({ url: '/?t=AAPL' })).unmount;
  await until(() => company() === 'Apple Inc.', 'AAPL from the cache');
  await settle();
  expect(calls.filter((u) => u.endsWith('/AAPL.json'))).toHaveLength(1);
  await unmount();
  // another company: the link wins over the cache
  unmount = (await renderApp({ url: '/?t=JPM' })).unmount;
  await until(() => company() === 'JPMORGAN CHASE & CO', 'JPM from the link');
});
