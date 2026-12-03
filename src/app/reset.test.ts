/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { afterAll, beforeAll, expect, test } from 'bun:test';

beforeAll(() => GlobalRegistrator.register({ url: 'https://daggerok.github.io/fundamentals/' }));
afterAll(() => GlobalRegistrator.unregister());

// every app on daggerok.github.io shares one localStorage (one origin): 'accounts.prefs' and 'other-app.setting' stand
// for neighbours' keys that a reset of this app must never touch
test('Full reset removes every key of this app, one by one, and keeps the neighbours', async () => {
  const { appKeys, fullReset } = await import('./reset');
  ['fundamentals.prefs', 'fundamentals-theme', 'fundamentals-palette', 'fundamentals.lang', 'fundamentals.proxy-www', 'fundamentals.proxy-data', 'accounts.prefs', 'other-app.setting'].forEach((k) => localStorage.setItem(k, '1'));
  sessionStorage.setItem('fundamentals.session', '1');
  const clear = localStorage.clear;
  localStorage.clear = () => {
    throw new Error('clear() wipes every app of the origin');
  };
  let reloaded = false;
  // happy-dom has no IndexedDB: deleting the database fails quietly and the reset goes on
  await fullReset(() => {
    reloaded = true;
  });
  localStorage.clear = clear;
  expect(reloaded).toBe(true);
  expect(appKeys(localStorage)).toEqual([]);
  expect(appKeys(sessionStorage)).toEqual([]);
  expect(localStorage.getItem('accounts.prefs')).toBe('1');
  expect(localStorage.getItem('other-app.setting')).toBe('1');
  ['accounts.prefs', 'other-app.setting'].forEach((k) => localStorage.removeItem(k));
});
