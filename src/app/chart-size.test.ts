/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { bigFallback, bigWidth, roomHeight, tileHeight, tipBeside } from './chart-size';

test('a tile chart is 40 % of its width, 140 to 200 px tall', () => {
  expect(tileHeight(200)).toBe(140);
  expect(tileHeight(420)).toBe(168);
  expect(tileHeight(900)).toBe(200);
});

test('a big chart starts as wide as the full screen window less its padding: the screen less the gutter (16 px, 24 px from 1024) on both sides', () => {
  expect(bigWidth(1440)).toBe(1342); // 1440 - 48 - 50
  expect(bigWidth(390)).toBe(308); // 390 - 32 - 50
  expect(bigWidth(2560)).toBe(2462); // no 100rem cap any more
  expect(bigWidth(1023)).toBe(941);
  expect(bigWidth(1024)).toBe(926);
  expect(bigWidth(200)).toBe(200);
});

test('before its box is measured a big chart is as tall as the full screen window leaves, at least 200 px', () => {
  expect(bigFallback(1440, 900)).toBe(766); // 900 - 48 - 86
  expect(bigFallback(390, 844)).toBe(726); // 844 - 32 - 86
  expect(bigFallback(2056, 1290)).toBe(1156);
  expect(bigFallback(1000, 300)).toBe(200);
});

test('a big chart takes the room its box measured, never less than the least, the fallback before a measure', () => {
  expect(roomHeight({ measured: 812.6, fallback: 480 })).toBe(812);
  expect(roomHeight({ measured: 120, fallback: 480 })).toBe(200);
  expect(roomHeight({ measured: 0, fallback: 480 })).toBe(480);
  expect(roomHeight({ measured: 90, fallback: 480, least: 80 })).toBe(90);
});

test('the tip of a big chart with several lines stands beside the crosshair: right of it in the left half, left of it in the right half', () => {
  expect(tipBeside(100, 1342)).toEqual({ left: 112 });
  expect(tipBeside(670.4, 1342)).toEqual({ left: 682 });
  expect(tipBeside(671, 1342)).toEqual({ right: 683 });
  expect(tipBeside(1300, 1342)).toEqual({ right: 54 });
  expect(tipBeside(50, 308, 8)).toEqual({ left: 58 });
});
