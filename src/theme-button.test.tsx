/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The theme button (UI review U29, pattern theme-toggle) drawn on happy-dom: light -> dark -> system, the icon is the
// theme in use, the choice is stored under fundamentals-theme and <html> follows; Settings draws the same button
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
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});
const button = () => document.querySelector<HTMLElement>('[data-theme-button]')!;

test('the button cycles light, dark, system; stores the choice; <html> follows; the title says what a click does', async () => {
  const { press, renderApp } = await kit();
  localStorage.setItem('fundamentals-theme', 'light');
  unmount = (await renderApp()).unmount;
  expect(button().getAttribute('data-theme-button')).toBe('light');
  expect(button().textContent).toBe('☀');
  expect(button().title).toBe('Light theme. Click: dark theme');
  expect(document.documentElement.classList.contains('dark')).toBe(false);
  await press(button());
  expect(localStorage.getItem('fundamentals-theme')).toBe('dark');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(button().textContent).toBe('🌙');
  await press(button());
  expect(localStorage.getItem('fundamentals-theme')).toBe('system');
  expect(document.documentElement.dataset.themeMode).toBe('system');
  // happy-dom's system is light: the sun with an A
  expect(button().textContent).toBe('☀A');
  expect(document.documentElement.classList.contains('dark')).toBe(false);
});

test('without a stored choice the theme follows the system; Settings shows the same button', async () => {
  const { press, renderApp } = await kit();
  unmount = (await renderApp()).unmount;
  expect(button().getAttribute('data-theme-button')).toBe('system');
  expect(localStorage.getItem('fundamentals-theme')).toBeNull();
  await press(document.querySelector('[aria-controls="settings-wrap"]'));
  expect(document.querySelectorAll('#settings-wrap [data-theme-button]').length).toBe(1);
});

test('another tab saved a mode: the page follows it and writes nothing; other keys change nothing; a removed key means system', async () => {
  const { renderApp } = await kit();
  const { act } = await import('react');
  localStorage.setItem('fundamentals-theme', 'light');
  unmount = (await renderApp()).unmount;
  const send = (key: string, newValue: string | null) => act(async () => { window.dispatchEvent(new StorageEvent('storage', { key, newValue })); await new Promise((r) => setTimeout(r, 5)); });
  await send('fundamentals-theme', 'dark');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  expect(button().getAttribute('data-theme-button')).toBe('dark');
  expect(localStorage.getItem('fundamentals-theme')).toBe('light');
  await send('other-theme', 'light');
  expect(button().getAttribute('data-theme-button')).toBe('dark');
  await send('fundamentals-theme', null);
  expect(button().getAttribute('data-theme-button')).toBe('system');
  expect(button().textContent).toBe('☀A');
});
