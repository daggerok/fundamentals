/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { clearUrlState, readUrlState, urlFor, writeUrlState } from './url-state';

test('the address gives the ticker, the period and the view; junk is left out', () => {
  expect(readUrlState('?t=jpm&p=q&v=t')).toEqual({ ticker: 'JPM', mode: 'Q', view: 'T' });
  expect(readUrlState('?t=BRK.B')).toEqual({ ticker: 'BRK.B' });
  expect(readUrlState('?t=BF-B&v=C')).toEqual({ ticker: 'BF-B', view: 'C' });
  expect(readUrlState('')).toEqual({});
  expect(readUrlState('?t=<script>&p=X&v=Z')).toEqual({});
  expect(readUrlState('?t=TOOLONGTICKER1')).toEqual({});
  expect(readUrlState('?t=.A')).toEqual({});
});

test('a state as an address: path and hash kept, other parameters kept, empty fields removed', () => {
  const loc = { pathname: '/fundamentals/', search: '?x=1&t=AAPL', hash: '#top' };
  expect(urlFor({ ticker: 'JPM', mode: 'Q', view: 'T' }, loc)).toBe('/fundamentals/?x=1&t=JPM&p=Q&v=T#top');
  expect(urlFor({}, loc)).toBe('/fundamentals/?x=1#top');
  expect(urlFor({}, { pathname: '/', search: '?t=A&p=Y', hash: '' })).toBe('/');
  // one order for one state, whatever the address had
  expect(urlFor({ ticker: 'AAPL', mode: 'Y', view: 'T' }, { pathname: '/', search: '?v=C&p=Q', hash: '' })).toBe('/?t=AAPL&p=Y&v=T');
});

const fake = (search = '') => {
  const calls: string[] = [];
  const loc = { pathname: '/', search, hash: '' };
  const hist = {
    pushState: (_: unknown, __: string, url?: string | URL | null) => { calls.push(`push ${url}`); loc.search = String(url).slice(1); },
    replaceState: (_: unknown, __: string, url?: string | URL | null) => { calls.push(`replace ${url}`); loc.search = String(url).slice(1); },
  };
  return { calls, loc, hist };
};

test('a new company pushes, a switch replaces, the same address writes nothing; a reset clears it', () => {
  const { calls, loc, hist } = fake();
  writeUrlState({ ticker: 'AAPL', mode: 'Y', view: 'C' }, 'replace', hist, loc);
  writeUrlState({ ticker: 'AAPL', mode: 'Y', view: 'C' }, 'replace', hist, loc);
  writeUrlState({ ticker: 'JPM', mode: 'Y', view: 'C' }, 'push', hist, loc);
  writeUrlState({ ticker: 'JPM', mode: 'Q', view: 'C' }, 'replace', hist, loc);
  clearUrlState(hist, loc);
  expect(calls).toEqual(['replace /?t=AAPL&p=Y&v=C', 'push /?t=JPM&p=Y&v=C', 'replace /?t=JPM&p=Q&v=C', 'replace /']);
});

test('compare mode: the companies after t, p and v, commas kept, junk left out (U24)', () => {
  expect(readUrlState('?t=AAPL&p=Y&v=C&c=aapl,MSFT,%3Cx%3E')).toEqual({ ticker: 'AAPL', mode: 'Y', view: 'C', compare: ['AAPL', 'MSFT'] });
  expect(readUrlState('?c=')).toEqual({});
  const loc = { pathname: '/', search: '?x=1&c=JPM', hash: '' };
  expect(urlFor({ ticker: 'AAPL', mode: 'Y', view: 'C', compare: ['AAPL', 'MSFT', 'NVDA'] }, loc)).toBe('/?x=1&t=AAPL&p=Y&v=C&c=AAPL,MSFT,NVDA');
  expect(urlFor({ ticker: 'AAPL', compare: [] }, loc)).toBe('/?x=1&t=AAPL');
  expect(urlFor({ compare: ['GS'] }, { pathname: '/', search: '', hash: '' })).toBe('/?c=GS');
});
