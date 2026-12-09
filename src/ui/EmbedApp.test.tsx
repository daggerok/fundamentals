/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The embed's own period and view switches (owner 2026-12-09): a saved choice opens the page on it, a company without
// quarterly reports shows no Quarterly option, a click saves only the embed's prefixed key
import * as React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterAll(async () => {
  await new Promise((r) => setTimeout(r, 100));
  await GlobalRegistrator.unregister();
});

const file = (t: string) => readFileSync(join(__dirname, '..', '..', 'data', 'fundamentals', `${t}.json`), 'utf8');
/** the facts with every 10-Q row taken out: a company that files annual reports only */
const noQuarterly = (text: string): string => JSON.stringify(JSON.parse(text), (_k, v) => (Array.isArray(v) ? v.filter((r) => !(r && r.form === '10-Q')) : v));
const respond = (body: string) => new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });

async function open(ticker: string, search: string, body: string) {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { EmbedApp } = await import('./EmbedApp');
  const { readEmbed } = await import('../app/embed');
  (globalThis as { fetch: unknown }).fetch = async () => respond(body);
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(<EmbedApp embed={readEmbed(`?t=${ticker}&embed=1&head=0${search}`)!} />));
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  return { act, root };
}
const pill = (p: string) => document.querySelector<HTMLButtonElement>(`[data-pill="${p}"]`)!;
const on = () => document.querySelector('[data-period-choice]')!.getAttribute('data-period-choice');

test('a saved Quarterly opens on Quarterly; a click on Annual and on Table saves only fundamentals.embed', async () => {
  localStorage.clear();
  localStorage.setItem('fundamentals.embed', '{"period":"Q","view":"C"}');
  const { act, root } = await open('MA', '', file('MA'));
  expect(on()).toBe('Q');
  expect(pill('Q').disabled).toBe(false);
  const before = Object.keys(localStorage).sort();
  await act(async () => pill('Y').click());
  expect(on()).toBe('Y');
  await act(async () => document.querySelector<HTMLElement>('[data-toggle]')!.click());
  expect(document.querySelector('[data-toggle]')!.getAttribute('data-toggle')).toBe('T');
  expect(Object.keys(localStorage).sort()).toEqual(before);
  expect(JSON.parse(localStorage.getItem('fundamentals.embed')!)).toEqual({ period: 'Y', view: 'T' });
  expect(localStorage.getItem('fundamentals.prefs')).toBeNull();
  await act(async () => root.unmount());
});

test('with nothing saved the address decides; a company without quarterly reports has the Quarterly pill switched off', async () => {
  localStorage.clear();
  const first = await open('MA', '&v=T', file('MA'));
  expect(on()).toBe('Y');
  expect(document.querySelector('[data-toggle]')!.getAttribute('data-toggle')).toBe('T');
  await first.act(async () => first.root.unmount());
  const second = await open('MA', '', noQuarterly(file('MA')));
  expect(pill('Q').disabled).toBe(true);
  expect(pill('TTM').disabled).toBe(true);
  expect(pill('Y').disabled).toBe(false);
  expect(localStorage.length).toBe(0);
  await second.act(async () => second.root.unmount());
});
