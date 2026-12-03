/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Behaviour of the App shell drawn on happy-dom (the accounts way), in place of the checks that matched the source text
// of main.tsx: the Debug and Settings menus, the Prefer USD choice of a non-USD filer and the proxy dots in CACHE and LIVE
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
/** the box a menu button opens is drawn right after the button */
const menuOf = (label: string) => (labelled(label).nextElementSibling as HTMLElement | null);
const labelled = (label: string) => {
  const el = document.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  if (!el) throw new Error(`no ${label}`);
  return el;
};
const widthOf = (el: Element | null) => el?.className.match(/\bw-\[[^\]]+\]/)?.[0];

test('Debug is a dialog with reporting, connection and activity, as wide as Settings and anchored on the left', async () => {
  const { press } = await kit();
  await draw();
  await press(labelled('Open debug panel'));
  await press(labelled('Settings'));
  const debug = document.querySelector('[role="dialog"][aria-label="Debug"]');
  expect(debug).not.toBeNull();
  const text = debug!.textContent ?? '';
  expect(text).toContain('Reporting');
  expect(text).toContain('Data connection');
  expect(text).toContain('Recent activity');
  // the old console strip under the toolbar is gone
  expect(document.querySelector('.console-wrap')).toBeNull();
  const settings = menuOf('Settings');
  expect(widthOf(debug)).toBeDefined();
  expect(widthOf(debug)).toBe(widthOf(settings));
  expect(debug!.className).toContain('left-0');
  expect(settings!.className).toContain('right-0');
});

test('both menus stay open until their own button toggles them, are not saved and start closed after a reload', async () => {
  const { press, readPrefs } = await kit();
  await draw();
  expect(menuOf('Open debug panel')).toBeNull();
  expect(menuOf('Settings')).toBeNull();
  await press(labelled('Open debug panel'));
  await press(labelled('Settings'));
  // opening one does not close the other
  expect(document.querySelector('[role="dialog"][aria-label="Debug"]')).not.toBeNull();
  expect(menuOf('Settings')).not.toBeNull();
  // a press on the page under them closes nothing
  const { act } = await import('react');
  await act(async () => {
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  });
  expect(document.querySelector('[role="dialog"][aria-label="Debug"]')).not.toBeNull();
  expect(menuOf('Settings')).not.toBeNull();
  expect(labelled('Settings').getAttribute('aria-expanded')).toBe('true');
  // the open menus are session UI only
  expect(Object.keys(readPrefs()).filter((k) => /debug|settings/i.test(k))).toEqual([]);
  await press(labelled('Open debug panel'));
  expect(document.querySelector('[role="dialog"][aria-label="Debug"]')).toBeNull();
  expect(menuOf('Settings')).not.toBeNull();
  // a reload: both closed again
  await unmount!();
  await draw();
  expect(menuOf('Open debug panel')).toBeNull();
  expect(menuOf('Settings')).toBeNull();
  expect(labelled('Settings').getAttribute('aria-expanded')).toBe('false');
});

const preferUsdBox = () =>
  Array.from(document.querySelectorAll('label')).find((l) => l.textContent?.includes('Prefer USD currency'))?.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? null;

test('a non-USD filer shows its own currency and offers a Prefer USD checkbox that is saved', async () => {
  const { loadSaved, press, readPrefs, savePrefs } = await kit();
  savePrefs({ ticker: 'TSM', dataSource: 'cache', view: 'T', mode: 'Y' });
  await draw();
  await loadSaved();
  // issuer currency by default: the table says TWD
  expect(document.body.textContent).toContain('TWD M');
  await press(labelled('Settings'));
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
  await press(labelled('Settings'));
  expect(preferUsdBox()!.checked).toBe(true);
});

test('a USD filer gets no Prefer USD checkbox', async () => {
  const { loadSaved, press, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  await draw();
  await loadSaved();
  await press(labelled('Settings'));
  expect(menuOf('Settings')).not.toBeNull();
  expect(preferUsdBox()).toBeNull();
});

const dots = () => document.querySelector<HTMLElement>('[data-proxy-indicators]')!;
const dotClasses = () => Array.from(dots().children).map((d) => d.className);
const statusTexts = () => Array.from(menuOf('Settings')!.querySelectorAll('span')).map((s) => s.textContent ?? '').filter((s) => s.startsWith('●'));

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
    expect(c).not.toMatch(/bg-(emerald|indigo)-/);
  });
  await press(labelled('Settings'));
  expect(statusTexts()).toEqual(['● n/a', '● n/a']);
});

test('in LIVE mode the dots and the labels say online or offline', async () => {
  const { press, savePrefs } = await kit();
  savePrefs({ dataSource: 'live' });
  await draw();
  expect(dots().getAttribute('data-proxy-indicators')).toBe('live');
  // the ticker list came from the static file (www ok), no company loaded through the data proxy yet (offline)
  const [www, data] = dotClasses();
  expect(www).toMatch(/bg-(emerald|indigo)-/);
  expect(data).toContain('bg-red-500');
  await press(labelled('Settings'));
  expect(statusTexts()).toEqual(['● online', '● offline']);
});
