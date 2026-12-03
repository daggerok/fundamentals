/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Behaviour of the App shell drawn on happy-dom (the accounts way), in place of the checks that matched the source text
// of main.tsx: the Debug and Settings slide panels (UI review U2, U3), the Prefer USD choice of a non-USD filer and the proxy dots in CACHE and LIVE
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // the App writes its activity log to the console too: quiet here, the Debug panel test reads it from the page
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
beforeEach(async () => {
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  stubFetch();
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});

const draw = async () => {
  unmount = (await (await kit()).renderApp()).unmount;
};
const labelled = (label: string) => {
  const el = document.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  if (!el) throw new Error(`no ${label}`);
  return el;
};
const gear = () => document.querySelector<HTMLElement>('[aria-controls="settings-wrap"]')!;
const debugButton = () => document.querySelector<HTMLElement>('[aria-controls="debug-wrap"]')!;
const panelOf = (id: string) => document.getElementById(id)!;
const isOpen = (id: string) => !panelOf(id).hasAttribute('inert');

test('Settings and Debug start closed and inert; ⚙️ opens Settings, Escape closes it and gives the focus back to ⚙️', async () => {
  const { key, press } = await kit();
  await draw();
  expect(isOpen('settings-wrap')).toBe(false);
  expect(isOpen('debug-wrap')).toBe(false);
  gear().focus();
  await press(gear());
  expect(isOpen('settings-wrap')).toBe(true);
  expect(gear().getAttribute('aria-expanded')).toBe('true');
  panelOf('settings-wrap').querySelector<HTMLInputElement>('#proxy-www-url')!.focus();
  await key('Escape');
  expect(isOpen('settings-wrap')).toBe(false);
  expect(gear().getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(gear());
});

test('a press on the page does not close a panel; its own button and ✕ do (owner: menus stay open until toggled)', async () => {
  const { press } = await kit();
  const { act } = await import('react');
  await draw();
  await press(gear());
  const footer = document.querySelector('footer')!;
  await act(async () => {
    [document.body, footer].forEach((el) => {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
  });
  expect(isOpen('settings-wrap')).toBe(true);
  // a toolbar control under an open panel works and keeps it open
  await press(document.querySelector('[data-theme-button]'));
  expect(isOpen('settings-wrap')).toBe(true);
  await press(gear());
  expect(isOpen('settings-wrap')).toBe(false);
  await press(gear());
  await press(panelOf('settings-wrap').querySelector('[aria-label="Close"]'));
  expect(isOpen('settings-wrap')).toBe(false);
});

test('one panel at a time: opening Debug closes Settings and back', async () => {
  const { press } = await kit();
  await draw();
  await press(gear());
  await press(debugButton());
  expect(isOpen('debug-wrap')).toBe(true);
  expect(isOpen('settings-wrap')).toBe(false);
  expect(gear().getAttribute('aria-expanded')).toBe('false');
  await press(gear());
  expect(isOpen('settings-wrap')).toBe(true);
  expect(isOpen('debug-wrap')).toBe(false);
});

test('the open panel is not saved: both are closed after a reload', async () => {
  const { press, readPrefs } = await kit();
  await draw();
  await press(debugButton());
  expect(Object.keys(readPrefs()).filter((k) => /debug|settings|panel/i.test(k))).toEqual([]);
  await unmount!();
  await draw();
  expect(isOpen('settings-wrap')).toBe(false);
  expect(isOpen('debug-wrap')).toBe(false);
});

test('Debug shows the reporting, the data connection and the recent activity', async () => {
  const { press } = await kit();
  await draw();
  await press(debugButton());
  const text = panelOf('debug-wrap').textContent ?? '';
  expect(text).toContain('Reporting');
  expect(text).toContain('Data connection');
  expect(text).toContain('Recent activity');
  // the activity log of the start: the ticker list came from the static file
  expect(text).toContain('static tickers');
});

const preferUsdBox = () =>
  Array.from(document.querySelectorAll('label')).find((l) => l.textContent?.includes('Prefer USD currency'))?.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? null;

test('a non-USD filer shows its own currency and offers a Prefer USD checkbox that is saved', async () => {
  const { loadSaved, press, readPrefs, savePrefs } = await kit();
  savePrefs({ ticker: 'TSM', dataSource: 'cache', view: 'T', mode: 'Y' });
  await draw();
  await loadSaved();
  // issuer currency by default: the section heads say TWD, once each (ui/format.ts)
  expect(Array.from(document.querySelectorAll('[data-section-unit]')).map((u) => u.textContent)).toEqual(['TWD, millions', 'TWD, millions', 'TWD, millions']);
  await press(gear());
  const box = preferUsdBox();
  expect(box).not.toBeNull();
  expect(box!.checked).toBe(false);
  await press(box);
  expect(preferUsdBox()!.checked).toBe(true);
  expect(readPrefs().preferUsd).toBe(true);
  // a reload keeps the choice
  await unmount!();
  await draw();
  await loadSaved();
  await press(gear());
  expect(preferUsdBox()!.checked).toBe(true);
});

test('a USD filer gets no Prefer USD checkbox', async () => {
  const { loadSaved, press, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  await draw();
  await loadSaved();
  await press(gear());
  expect(isOpen('settings-wrap')).toBe(true);
  expect(preferUsdBox()).toBeNull();
});

const dots = () => document.querySelector<HTMLElement>('[data-proxy-indicators]')!;
const dotClasses = () => Array.from(dots().children).map((d) => d.className);
const statusTexts = () => Array.from(panelOf('settings-wrap').querySelectorAll('span')).map((s) => s.textContent ?? '').filter((s) => s.startsWith('●'));

test('in CACHE mode the proxy dots are muted and every proxy status says n/a', async () => {
  const { press, savePrefs } = await kit();
  savePrefs({ dataSource: 'cache' });
  await draw();
  expect(dots().getAttribute('data-proxy-indicators')).toBe('disabled');
  expect(dots().title).toContain('disabled in CACHE mode');
  // grey, neither the online colour nor the offline red
  dotClasses().forEach((c) => {
    expect(c).toContain('bg-slate-400/50');
    expect(c).not.toContain('bg-red-500');
    expect(c).not.toContain('bg-[var(--brand-ring)]');
  });
  await press(gear());
  expect(statusTexts()).toEqual(['● n/a', '● n/a']);
});

test('in LIVE mode the dots and the labels say online or offline', async () => {
  const { press, savePrefs } = await kit();
  savePrefs({ dataSource: 'live' });
  await draw();
  expect(dots().getAttribute('data-proxy-indicators')).toBe('live');
  // the ticker list came from the static file (www ok), no company loaded through the data proxy yet (offline)
  const [www, data] = dotClasses();
  expect(www).toContain('bg-[var(--brand-ring)]');
  expect(data).toContain('bg-red-500');
  await press(gear());
  expect(statusTexts()).toEqual(['● online', '● offline']);
});
