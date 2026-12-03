/// <reference types="bun" />
/// <reference lib="esnext" />
// copied from accounts src/viewer/app/fundamentals.test.ts (the URL rules), pattern copy-sibling-app-behavior
import { expect, test } from 'bun:test';
import { coveredBy, stocksFrame, stocksMetaUrl, stocksTicker, stocksUrl } from './stocks';

test('a company opens its ticker page in the Stocks tab of the investments site; a class share with a dash like SEC', () => {
  expect(stocksUrl('AAPL')).toBe('https://daggerok.github.io/investments/#stocks/ticker=AAPL');
  expect(stocksUrl('BRK-B')).toBe('https://daggerok.github.io/investments/#stocks/ticker=BRK-B');
  expect(stocksUrl('BRK/B')).toBe('https://daggerok.github.io/investments/#stocks/ticker=BRK-B');
  expect(stocksUrl('brk.b')).toBe('https://daggerok.github.io/investments/#stocks/ticker=BRK-B');
  expect(stocksUrl(' jpm ')).toBe('https://daggerok.github.io/investments/#stocks/ticker=JPM');
  expect(stocksUrl('')).toBeNull();
  expect(stocksUrl(undefined)).toBeNull();
  expect(stocksTicker('A&B')).toBe('A%26B');
});

test('the window shows the Stocks app alone, in the theme and language of this page', () => {
  expect(stocksFrame('BRK-B')).toBe('https://daggerok.github.io/Stocks/?embed=1&theme=light&lang=en#ticker=BRK-B');
  expect(stocksFrame('KO', true, 'ru')).toBe('https://daggerok.github.io/Stocks/?embed=1&theme=dark&lang=ru#ticker=KO');
  expect(stocksFrame(null)).toBeNull();
});

test('Stocks covers a company when its file is there: 404 is no, 2xx yes, anything else unknown (the link stays)', () => {
  expect(stocksMetaUrl('BF.B')).toBe('https://daggerok.github.io/Stocks/api/stocks/companies/BF-B/meta.json');
  expect(stocksMetaUrl('')).toBeNull();
  expect(coveredBy(200)).toBe(true);
  expect(coveredBy(204)).toBe(true);
  expect(coveredBy(404)).toBe(false);
  expect(coveredBy(500)).toBeNull();
  expect(coveredBy(0)).toBeNull();
  expect(coveredBy(null)).toBeNull();
});
