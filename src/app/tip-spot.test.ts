/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { tipSpot } from './tip-spot';

const view = { width: 1000, height: 800 };

test('an anchor near the top opens the tip under it, one near the bottom over it', () => {
  expect(tipSpot({ anchor: { left: 100, top: 40, bottom: 60 }, width: 320, view })).toEqual({ left: 100, top: 64, maxHeight: 728 });
  expect(tipSpot({ anchor: { left: 100, top: 700, bottom: 720 }, width: 320, view })).toEqual({ left: 100, bottom: 104, maxHeight: 688 });
});

test('the tip stays 8 px inside the window on both sides', () => {
  expect(tipSpot({ anchor: { left: 950, top: 40, bottom: 60 }, width: 320, view }).left).toBe(672);
  expect(tipSpot({ anchor: { left: -20, top: 40, bottom: 60 }, width: 320, view }).left).toBe(8);
});
