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

const preferUsdBox = () => document.querySelector<HTMLInputElement>('#settings-wrap input[type="checkbox"][aria-label="Prefer USD currency"]');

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
  expect(debugButton().title).toContain('disabled in CACHE mode');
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

const navbar = () => document.querySelector('header')!;

test('the start gives the focus to the load button only while nothing else has it', async () => {
  const { savePrefs } = await kit();
  const { act } = await import('react');
  savePrefs({ ticker: 'AAPL', dataSource: 'cache' });
  // the timer of the start is held back and run by hand: on a slow machine it comes after the first click
  const real = window.setTimeout;
  const held: Array<() => void> = [];
  window.setTimeout = ((run: () => void, ms?: number) => (ms === 50 ? held.push(run) : real(run, ms))) as unknown as typeof window.setTimeout;
  try {
    await draw();
  } finally {
    window.setTimeout = real;
  }
  expect(held).toHaveLength(1);
  gear().focus();
  await act(async () => held[0]!());
  expect(document.activeElement).toBe(gear());
  gear().blur();
  await act(async () => held[0]!());
  expect(document.activeElement).toBe(labelled('Load company data'));
});

test('the navbar of the sibling apps: the logo, the period as a radiogroup with names, the view as a switch, no data source', async () => {
  const { key, press, readPrefs, savePrefs } = await kit();
  savePrefs({ dataSource: 'cache', mode: 'Y', view: 'T' });
  await draw();
  expect(navbar().querySelector('h1')!.textContent).toBe('Fundamentals');
  const group = navbar().querySelector('[role="radiogroup"]')!;
  expect(group.getAttribute('aria-label')).toBe('Period');
  const radios = Array.from(group.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
  // one switch for the period (owner 2026-12-04); in the table TTM is off: the table has its own TTM column
  expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual([
    'Annual: each fiscal year (10-K)',
    'Quarters: each quarter on its own (10-Q; for a foreign company its 6-K reports)',
    'TTM: the last 4 quarters at each quarter: Only for the charts: the table has its own TTM column',
  ]);
  expect(radios.map((r) => r.disabled)).toEqual([false, false, true]);
  expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
  await press(radios[1]!);
  expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
  expect(readPrefs().mode).toBe('Q');
  // one Tab stop, the chosen period; the arrows move the choice around the ends and skip a switched-off option
  expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
  radios[1]!.focus();
  // right from Quarters skips the switched-off TTM and goes round to Annual
  await key('ArrowRight', radios[1]!);
  expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
  expect(document.activeElement).toBe(radios[0]!);
  expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  await key('ArrowLeft', radios[0]!);
  expect(document.activeElement).toBe(radios[1]!);
  await key('Home', radios[1]!);
  expect(readPrefs().mode).toBe('Y');
  await key('End', radios[0]!);
  expect(readPrefs().mode).toBe('Q');
  await key('ArrowUp', radios[1]!);
  expect(readPrefs().mode).toBe('Y');
  const view = navbar().querySelector<HTMLButtonElement>('[role="switch"]')!;
  expect(view.getAttribute('aria-label')).toBe('Charts / table');
  expect(view.textContent).toBe('ChartsTable');
  // checked = the second choice, the table; a click flips it to charts and the title says what the next click does
  expect(view.getAttribute('aria-checked')).toBe('true');
  expect(view.title).toBe('Show charts');
  await press(view);
  expect(view.getAttribute('aria-checked')).toBe('false');
  expect(view.title).toBe('Show the table');
  expect(readPrefs().view).toBe('C');
  // CACHE or LIVE lives in Settings only (UI review U31), as a switch there
  expect(navbar().textContent).not.toContain('CACHE');
  expect(panelOf('settings-wrap').querySelector('[role="switch"][data-toggle="cache"]')).not.toBeNull();
});

test('the window scrolls the page (GoFullPage captures it whole): the navbar sticks on top, the footer stays in the bottom gutter', async () => {
  const { loadSaved, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', mode: 'Y', view: 'T' });
  await draw();
  await loadSaved();
  const shell = document.getElementById('root')!.firstElementChild!;
  expect(shell.className).toContain('min-h-dvh');
  expect(shell.className).not.toMatch(/(^| )h-dvh/);
  const scroll = shell.querySelector('[data-scroll]')!;
  // no box of its own scrolls the content: a full-page capture scrolls the window only
  expect(scroll.className).not.toContain('overflow-y-auto');
  expect(navbar().closest('[data-navbar]')!.className).toContain('sticky');
  expect(scroll.querySelectorAll('[data-card^="section."] h2').length).toBe(4);
  expect(scroll.contains(navbar())).toBe(false);
  // the footer is the last part of the shell, outside the scrolling middle, its height the gutter (16 px, 24 px from lg)
  const footer = shell.lastElementChild!;
  expect(footer.tagName).toBe('FOOTER');
  expect(footer.className).toContain('fixed');
  // the content ends one footer height above the bottom
  expect(scroll.className).toContain('pb-4');
  expect(scroll.className).toContain('lg:pb-6');
  expect(footer.className).toContain('min-h-4');
  expect(footer.className).toContain('lg:min-h-6');
});

const section = (id: string) => panelOf('settings-wrap').querySelector<HTMLElement>(`[data-section="${id}"]`)!;

test('Settings in two folding sections: a folded one stays folded after a reload, the other stays open', async () => {
  const { press } = await kit();
  await draw();
  await press(gear());
  expect(Array.from(panelOf('settings-wrap').querySelectorAll('[data-section]')).map((s) => s.getAttribute('data-section'))).toEqual(['preferences', 'data']);
  expect(section('data').getAttribute('data-open')).toBe('yes');
  const head = section('data').querySelector<HTMLButtonElement>('button[aria-expanded]')!;
  await press(head);
  expect(section('data').getAttribute('data-open')).toBe('no');
  expect(head.getAttribute('aria-expanded')).toBe('false');
  // a folded section is inert: its fields leave the Tab order
  expect(section('data').querySelector('.slide-wrap')!.hasAttribute('inert')).toBe(true);
  expect(JSON.parse(localStorage.getItem('fundamentals-settings-sections')!)).toEqual({ data: false });
  await unmount!();
  await draw();
  await press(gear());
  expect(section('data').getAttribute('data-open')).toBe('no');
  expect(section('preferences').getAttribute('data-open')).toBe('yes');
  // the period and the view are the navbar's, the resets are in the panel's head
  expect(panelOf('settings-wrap').querySelector('[role="radiogroup"][aria-label="Period"], [data-toggle="C"], [data-toggle="T"]')).toBeNull();
  expect(panelOf('settings-wrap').querySelector('.panel-head [data-resets]')).not.toBeNull();
});

test('the text size goes in steps in Settings only, 100% by default; a step sets --scale and is saved', async () => {
  const { loadSaved, press, readPrefs, savePrefs } = await kit();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  await draw();
  await loadSaved();
  // no slider in the section heads or on the navbar (UI review U27); the one slider is in Settings, beside A- and A+
  expect(Array.from(document.querySelectorAll('input[type="range"]')).filter((el) => !el.closest('#settings-wrap')).length).toBe(0);
  await press(gear());
  const size = () => panelOf('settings-wrap').querySelector<HTMLElement>('[data-text-size]')!;
  expect(size().getAttribute('data-text-size')).toBe('1');
  expect(document.documentElement.style.getPropertyValue('--scale')).toBe('1');
  await press(size().querySelector('[aria-label="Larger text"]'));
  await press(size().querySelector('[aria-label="Larger text"]'));
  expect(size().getAttribute('data-text-size')).toBe('1.25');
  expect(size().textContent).toContain('125%');
  expect(document.documentElement.style.getPropertyValue('--scale')).toBe('1.25');
  expect(readPrefs().scale).toBe(1.25);
  expect(readPrefs().ticker).toBe('AAPL');
  await press(size().querySelector('[aria-label="Text size back to 100%"]'));
  expect(readPrefs().scale).toBe(1);
  expect(document.documentElement.style.getPropertyValue('--scale')).toBe('1');
});

test('Settings has the Scrollbars of accounts: the sides (right and below by default, any number) and the seconds they stay', async () => {
  const { press } = await kit();
  const { saveSides, gutterSides } = await import('./app/gutter-sides');
  const { saveShown, scrollShown } = await import('./app/scroll-shown');
  await draw();
  const sides = panelOf('settings-wrap').querySelector<HTMLElement>('[data-scrollbar-sides]')!;
  expect(sides.getAttribute('data-scrollbar-sides')).toBe('right,bottom');
  const left = Array.from(sides.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent === 'Left')!;
  expect(left.getAttribute('aria-pressed')).toBe('false');
  await press(left);
  expect(gutterSides.get()).toEqual(['right', 'bottom', 'left']);
  expect(localStorage.getItem('fundamentals.scrollbars')).toBe('right,bottom,left');
  const five = panelOf('settings-wrap').querySelector<HTMLElement>('[data-scrollbar-seconds] [data-pill="5"]')!;
  await press(five);
  expect(scrollShown.get()).toBe(5);
  expect(localStorage.getItem('fundamentals.scrollbarSeconds')).toBe('5');
  saveSides(['right', 'bottom']);
  saveShown(3);
});
