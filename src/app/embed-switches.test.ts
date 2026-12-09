/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { applySet, hostAllowed, readHostWord, switchesMessage, switchesPoster, type SwitchesState } from './embed-switches';

const state: SwitchesState = {
  period: 'Y', view: 'C', hosted: false,
  periods: [{ id: 'Y', label: 'Annual', short: 'Y', name: 'Annual', off: null }, { id: 'Q', label: 'Quarters', short: 'Q', name: 'Quarters', off: null }, { id: 'TTM', label: 'TTM', short: 'TTM', name: 'TTM', off: null }],
  views: [{ id: 'C', label: 'Charts', name: 'Show charts' }, { id: 'T', label: 'Table', name: 'Show the table' }],
  labels: { period: 'Period', view: 'Charts / table' },
};

test('the message carries an upper case ticker', () => {
  const m = switchesMessage('amgn', state);
  expect(m.ticker).toBe('AMGN');
  expect(m.type).toBe('fundamentals:switches');
});

test('the poster says each state once', () => {
  const posted: unknown[][] = [];
  const post = switchesPoster({ postMessage: (m, o) => posted.push([m, o]) });
  post(switchesMessage('AMGN', state));
  post(switchesMessage('AMGN', state));
  expect(posted.length).toBe(1);
  expect(posted[0]![1]).toBe('*');
  post(switchesMessage('AMGN', { ...state, hosted: true }));
  expect(posted.length).toBe(2);
});

test('words of the host', () => {
  const host = (switches: string, ticker = 'amgn') => ({ type: 'fundamentals:host', ticker, switches });
  expect(readHostWord(host('host'), 'AMGN')).toEqual({ kind: 'claim', on: true });
  expect(readHostWord(host('own'), 'AMGN')).toEqual({ kind: 'claim', on: false });
  expect(readHostWord(host('x'), 'AMGN')).toBeNull();
  expect(readHostWord(host('host', 'MSFT'), 'AMGN')).toBeNull();
  const set = (o: object) => ({ type: 'fundamentals:set', ticker: 'AMGN', ...o });
  expect(readHostWord(set({ period: 'Q' }), 'AMGN')).toEqual({ kind: 'set', period: 'Q' });
  expect(readHostWord(set({ period: 'W', view: 'T' }), 'AMGN')).toEqual({ kind: 'set', view: 'T' });
  expect(readHostWord(set({ period: 'W' }), 'AMGN')).toBeNull();
  for (const junk of [null, 'x', {}]) expect(readHostWord(junk, 'AMGN')).toBeNull();
});

test('who may speak', () => {
  const own = 'https://daggerok.github.io';
  expect(hostAllowed(own, own)).toBe(true);
  expect(hostAllowed('http://127.0.0.1:1234', own)).toBe(true);
  expect(hostAllowed('http://localhost', own)).toBe(true);
  expect(hostAllowed('https://evil.example', own)).toBe(false);
  expect(hostAllowed('https://daggerok.github.io.evil.example', own)).toBe(false);
});

test('a click of the host', () => {
  const tableTtm = (p: string, v: string) => (p === 'TTM' && v === 'T' ? ('table-ttm' as const) : null);
  expect(applySet({ period: 'Y', view: 'C' }, { period: 'TTM' }, () => null)).toEqual({ period: 'TTM', view: 'C' });
  expect(applySet({ period: 'Y', view: 'T' }, { period: 'TTM' }, tableTtm)).toEqual({ period: 'Y', view: 'T' });
  expect(applySet({ period: 'TTM', view: 'C' }, { view: 'T' }, tableTtm)).toEqual({ period: 'TTM', view: 'T' });
  expect(applySet({ period: 'Q', view: 'C' }, { period: 'Y', view: 'T' }, () => null)).toEqual({ period: 'Y', view: 'T' });
});
