/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The color palette in ⚙️ Settings (UI review U30, pattern color-palettes) drawn on happy-dom: green by default, a click
// on another palette recolours <html> at once and stores the choice under fundamentals-palette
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
beforeEach(async () => {
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  stubFetch();
  delete document.documentElement.dataset.palette;
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});
const choice = (p: string) => document.querySelector<HTMLElement>(`#settings-wrap [data-palette-choice="${p}"]`);
const checked = () => Array.from(document.querySelectorAll('#settings-wrap [data-palette-choice]')).filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.getAttribute('data-palette-choice'));

test('green by default, nothing stored; a click on Indigo Desk recolours at once and is remembered', async () => {
  const { press, renderApp } = await kit();
  unmount = (await renderApp()).unmount;
  await press(document.querySelector('[aria-controls="settings-wrap"]'));
  expect(Array.from(document.querySelectorAll('#settings-wrap [data-palette-choice]')).map((b) => b.textContent)).toEqual(['Emerald Ledger', 'Indigo Desk', 'Ocean blue']);
  expect(checked()).toEqual(['green']);
  expect(document.documentElement.dataset.palette).toBe('green');
  expect(localStorage.getItem('fundamentals-palette')).toBeNull();
  await press(choice('indigo'));
  expect(checked()).toEqual(['indigo']);
  expect(document.documentElement.dataset.palette).toBe('indigo');
  expect(localStorage.getItem('fundamentals-palette')).toBe('indigo');
});

test('the palettes are one Tab stop, the chosen one; an arrow chooses the next and wraps around', async () => {
  const { key, press, renderApp } = await kit();
  unmount = (await renderApp()).unmount;
  await press(document.querySelector('[aria-controls="settings-wrap"]'));
  const tabs = () => ['green', 'indigo', 'blue'].map((p) => choice(p)!.tabIndex);
  expect(tabs()).toEqual([0, -1, -1]);
  await key('ArrowLeft', choice('green')!);
  expect(checked()).toEqual(['blue']);
  expect(document.activeElement).toBe(choice('blue'));
  expect(localStorage.getItem('fundamentals-palette')).toBe('blue');
  expect(tabs()).toEqual([-1, -1, 0]);
  await key('ArrowDown', choice('blue')!);
  expect(checked()).toEqual(['green']);
});

test('a stored palette is the chosen one; the words follow the language', async () => {
  const { renderApp, press } = await kit();
  localStorage.setItem('fundamentals-palette', 'blue');
  localStorage.setItem('fundamentals.lang', 'ru');
  unmount = (await renderApp()).unmount;
  await press(document.querySelector('[aria-controls="settings-wrap"]'));
  expect(checked()).toEqual(['blue']);
  expect(document.documentElement.dataset.palette).toBe('blue');
  expect(document.querySelector('#settings-wrap [data-palette-picker]')!.getAttribute('aria-label')).toBe('Цветовая палитра');
  expect(choice('blue')!.textContent).toBe('Синий океан');
  expect(choice('indigo')!.title).toBe('Глубокие акценты индиго');
});
