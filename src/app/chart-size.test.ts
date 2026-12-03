/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { bigHeight, bigWidth, tileHeight } from './chart-size';

test('a tile chart is 40 % of its width, 140 to 200 px tall', () => {
  expect(tileHeight(200)).toBe(140);
  expect(tileHeight(420)).toBe(168);
  expect(tileHeight(900)).toBe(200);
});

test('a big chart starts at the width of the window less its padding: 96 % of the screen, 16 px off a phone, 100rem at most', () => {
  expect(bigWidth(1440)).toBe(1332); // 96 % of 1440 = 1382.4, less 50
  expect(bigWidth(390)).toBe(308); // 390 - 32 = 358, less 50
  expect(bigWidth(2560)).toBe(1550); // 1600, less 50
  expect(bigWidth(200)).toBe(200);
});

test('a big chart is 45 % of its width, no taller than the screen leaves, at least 220 px', () => {
  expect(bigHeight(1332, 900)).toBe(599);
  expect(bigHeight(1332, 600)).toBe(470); // 600 - 130
  expect(bigHeight(308, 844)).toBe(220);
  expect(bigHeight(1000, 300)).toBe(220);
});
