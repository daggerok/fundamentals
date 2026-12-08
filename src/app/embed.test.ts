/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { HEIGHT_MESSAGE, MISSING_MESSAGE, SECTIONS_MESSAGE, heightMessage, heightPoster, missingMessage, readEmbed, sectionsMessage, sectionsPoster } from './embed';

test('embed mode only with embed=1; annual charts by default', () => {
  expect(readEmbed('')).toBeNull();
  expect(readEmbed('?t=NFLX')).toBeNull();
  expect(readEmbed('?t=NFLX&embed=0')).toBeNull();
  expect(readEmbed('?t=NFLX&embed=true')).toBeNull();
  expect(readEmbed('?t=nflx&embed=1')).toEqual({ ticker: 'NFLX', mode: 'Y', view: 'C', theme: null, lang: null, header: true });
});

test('embed keeps p and v of the full page and takes the theme and the language of the page around it', () => {
  expect(readEmbed('?t=NFLX&p=Q&v=T&embed=1&theme=dark&lang=ru')).toEqual({ ticker: 'NFLX', mode: 'Q', view: 'T', theme: 'dark', lang: 'ru', header: true });
  expect(readEmbed('?embed=1&t=BRK-B&theme=light&lang=en')).toEqual({ ticker: 'BRK-B', mode: 'Y', view: 'C', theme: 'light', lang: 'en', header: true });
});

test('embed head=0 leaves the company header out; anything else keeps it', () => {
  expect(readEmbed('?t=COST&embed=1&head=0')!.header).toBe(false);
  expect(readEmbed('?t=COST&embed=1&head=1')!.header).toBe(true);
  expect(readEmbed('?t=COST&embed=1&head=no')!.header).toBe(true);
  expect(readEmbed('?t=COST&head=0')).toBeNull();
});

test('junk in embed mode: no ticker answers missing, a junk theme or language is the saved one', () => {
  expect(readEmbed('?embed=1')!.ticker).toBe('');
  expect(readEmbed('?embed=1&t=<script>')!.ticker).toBe('');
  expect(readEmbed('?embed=1&t=A&theme=blue&lang=de&p=X&v=Z')).toEqual({ ticker: 'A', mode: 'Y', view: 'C', theme: null, lang: null, header: true });
});

test('the messages to the page around it', () => {
  expect(heightMessage('NFLX', 1234.2)).toEqual({ type: HEIGHT_MESSAGE, ticker: 'NFLX', height: 1235 });
  expect(heightMessage('NFLX', 800)).toEqual({ type: 'fundamentals:height', ticker: 'NFLX', height: 800 });
  expect(heightMessage('NFLX', Number.NaN).height).toBe(0);
  expect(heightMessage('NFLX', -5).height).toBe(0);
  expect(missingMessage('SPY')).toEqual({ type: MISSING_MESSAGE, ticker: 'SPY' });
  expect(missingMessage('')).toEqual({ type: 'fundamentals:missing', ticker: '' });
});

test('the height is posted once per change, to any origin', () => {
  const sent: Array<[unknown, string]> = [];
  const post = heightPoster('NFLX', { postMessage: (m, o) => sent.push([m, o]) });
  post(500);
  post(499.6);
  post(501);
  post(501);
  post(300);
  expect(sent).toEqual([
    [{ type: 'fundamentals:height', ticker: 'NFLX', height: 500 }, '*'],
    [{ type: 'fundamentals:height', ticker: 'NFLX', height: 501 }, '*'],
    [{ type: 'fundamentals:height', ticker: 'NFLX', height: 300 }, '*'],
  ]);
});

test('the section tops: whole px rounded down, junk dropped; posted only when they change and never empty', () => {
  expect(sectionsMessage('COST', { income: 0, cash: 812.7, balance: 1650.2, pershare: Number.NaN })).toEqual({ type: SECTIONS_MESSAGE, ticker: 'COST', tops: { income: 0, cash: 812, balance: 1650 } });
  const sent: unknown[] = [];
  const post = sectionsPoster('COST', { postMessage: (m) => sent.push(m) });
  post({ income: 0, cash: 800.2 });
  post({ income: 0, cash: 800.9 });
  post({});
  post({ income: 0, cash: 900 });
  expect(sent).toEqual([
    { type: 'fundamentals:sections', ticker: 'COST', tops: { income: 0, cash: 800 } },
    { type: 'fundamentals:sections', ticker: 'COST', tops: { income: 0, cash: 900 } },
  ]);
});
