/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The phone toolbar (UI review U1, accounts ui/MobileMenu.tsx) drawn on happy-dom at 390 px: the icon buttons wait folded
// and inert under ☰, the theme button travels between its two slots. happy-dom does no layout: the widths (no sideways
// scroll, a search field of 150 px and more) are measured in Chrome, see the PR
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/', width: 390, height: 844 });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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

const fold = () => document.getElementById('nav-buttons')!;
const burger = () => document.querySelector<HTMLElement>('[data-menu-toggle]')!;
const traveler = () => document.querySelector('[data-traveler]')?.getAttribute('data-traveler') ?? null;
const resize = async (width: number) => {
  const { act } = await import('react');
  await act(async () => {
    (window as unknown as { happyDOM: { setViewport: (v: { width: number; height: number }) => void } }).happyDOM.setViewport({ width, height: 844 });
  });
};

test('on a phone the icon buttons are folded and inert until ☰; the theme button travels into their row and back', async () => {
  const { press } = await kit();
  unmount = (await (await kit()).renderApp()).unmount;
  expect(window.matchMedia('(max-width: 639.98px)').matches).toBe(true);
  expect(fold().hasAttribute('inert')).toBe(true);
  // Settings, the language and Debug are in the folded row; the search field and the load button are not
  expect(fold().querySelector('[aria-controls="settings-wrap"]')).not.toBeNull();
  expect(fold().querySelector('[aria-controls="debug-wrap"]')).not.toBeNull();
  expect(fold().querySelector('input[type="text"]')).toBeNull();
  expect(burger().getAttribute('aria-expanded')).toBe('false');
  expect(burger().getAttribute('aria-label')).toBe('Show the buttons');
  expect(traveler()).toBe('home');
  await press(burger());
  expect(fold().hasAttribute('inert')).toBe(false);
  expect(burger().getAttribute('aria-expanded')).toBe('true');
  expect(burger().getAttribute('aria-label')).toBe('Hide the buttons');
  expect(traveler()).toBe('away');
  // the theme button is drawn once in the toolbar, by the traveler (Settings draws the same component in its panel)
  expect(Array.from(document.querySelectorAll('[data-theme-button]')).filter((b) => !b.closest('#settings-wrap')).length).toBe(1);
  await press(burger());
  expect(fold().hasAttribute('inert')).toBe(true);
  expect(traveler()).toBe('home');
});

test('on a phone ✕ of the menu closes an open Settings panel too (owner 2026-12-04)', async () => {
  const { press } = await kit();
  unmount = (await (await kit()).renderApp()).unmount;
  await press(burger());
  const settings = fold().querySelector('[aria-controls="settings-wrap"]')!;
  await press(settings);
  expect(settings.getAttribute('aria-expanded')).toBe('true');
  await press(burger());
  expect(settings.getAttribute('aria-expanded')).toBe('false');
  expect(fold().hasAttribute('inert')).toBe(true);
});

test('from sm up nothing is folded: the buttons are never inert and the theme button stays in the row', async () => {
  await resize(1024);
  try {
    unmount = (await (await kit()).renderApp()).unmount;
    expect(fold().hasAttribute('inert')).toBe(false);
    expect(traveler()).toBeNull();
    expect(fold().querySelector('[data-theme-button]')).not.toBeNull();
  } finally {
    await resize(390);
  }
});
