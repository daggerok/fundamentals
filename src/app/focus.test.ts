/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// copied from accounts src/viewer/app/focus.test.ts (the keysAfter, trackKeys and trapIndex part), pattern no-leftover-focus
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { KEYS_ATTR, keysAfter, trackKeys, trapIndex } from './focus';

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());

test('the focus ring is on after Tab or an arrow along tabs or menu items, off after a pointer press, kept by other keys', () => {
  expect(keysAfter(false, { key: 'Tab', role: null })).toBe(true);
  expect(keysAfter(true, { pointer: true })).toBe(false);
  expect(keysAfter(false, { key: 'ArrowRight', role: 'tab' })).toBe(true);
  expect(keysAfter(false, { key: 'ArrowDown', role: 'menuitem' })).toBe(true);
  // ⚙️ clicked, then Esc: still no ring when the focus goes back to ⚙️
  expect(keysAfter(false, { key: 'Escape', role: null })).toBe(false);
  expect(keysAfter(true, { key: 'Escape', role: null })).toBe(true);
  // an arrow that scrolls the page or moves the caret in a field is not a step between controls
  expect(keysAfter(false, { key: 'ArrowDown', role: null })).toBe(false);
  expect(keysAfter(false, { key: 'Enter', role: 'button' })).toBe(false);
  expect(keysAfter(false, { key: ' ', role: 'button' })).toBe(false);
});

test('trackKeys marks <html> while the keys walk the page and stops when asked', () => {
  const root = document.documentElement;
  root.removeAttribute(KEYS_ATTR);
  const stop = trackKeys(document);
  const button = document.createElement('button');
  document.body.appendChild(button);
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(true);
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(true);
  button.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(false);
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(false);
  stop();
  button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
  expect(root.hasAttribute(KEYS_ATTR)).toBe(false);
  button.remove();
});

test('Tab and Shift+Tab wrap around inside a window and bring an outside focus in', () => {
  expect(trapIndex(3, 2, false)).toBe(0);
  expect(trapIndex(3, 0, true)).toBe(2);
  expect(trapIndex(3, 1, false)).toBeNull();
  expect(trapIndex(3, 1, true)).toBeNull();
  expect(trapIndex(3, -1, false)).toBe(0);
  expect(trapIndex(3, -1, true)).toBe(2);
  expect(trapIndex(1, 0, false)).toBe(0);
  expect(trapIndex(0, -1, false)).toBeNull();
});
