/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { loadStatus } from './status';

const base = { listLoading: false, loading: false, ticker: '', failed: false, company: null };

test('loading says what loads: the ticker list before any company, then the company searched', () => {
  expect(loadStatus({ ...base, listLoading: true })).toEqual({ kind: 'list' });
  expect(loadStatus({ ...base, loading: true, ticker: 'JPM' })).toEqual({ kind: 'company', sym: 'JPM' });
  // a company already on screen: the list loading behind it is not news
  expect(loadStatus({ ...base, listLoading: true, company: { ticker: 'AAPL', title: 'Apple Inc.' } })).toEqual({ kind: 'done', sym: 'AAPL', title: 'Apple Inc.' });
  // another company loads while one is on screen
  expect(loadStatus({ ...base, loading: true, ticker: 'JPM', company: { ticker: 'AAPL', title: 'Apple Inc.' } })).toEqual({ kind: 'company', sym: 'JPM' });
});

test('done names the company on screen; a failure and an empty page say nothing (the Banner is the alert)', () => {
  expect(loadStatus({ ...base, company: { ticker: 'JPM', title: 'JPMorgan Chase & Co' } })).toEqual({ kind: 'done', sym: 'JPM', title: 'JPMorgan Chase & Co' });
  expect(loadStatus({ ...base, company: { ticker: 'X' } })).toEqual({ kind: 'done', sym: 'X', title: 'X' });
  expect(loadStatus({ ...base, failed: true, company: { ticker: 'AAPL', title: 'Apple Inc.' } })).toEqual({ kind: 'none' });
  expect(loadStatus(base)).toEqual({ kind: 'none' });
});

test('a company whose dashboard could not be drawn is not on screen: the red notice in its place is the alert', () => {
  expect(loadStatus({ ...base, failed: true, company: { ticker: 'AAPL', title: 'Apple Inc.' } })).toEqual({ kind: 'none' });
  // the notice gone (another period draws it again): on screen once more
  expect(loadStatus({ ...base, failed: false, company: { ticker: 'AAPL', title: 'Apple Inc.' } })).toEqual({ kind: 'done', sym: 'AAPL', title: 'Apple Inc.' });
});

test('Compare mode names its companies, not the dashboard company behind it; a navbar load still says what loads', () => {
  const apple = { ticker: 'AAPL', title: 'Apple Inc.' };
  expect(loadStatus({ ...base, company: apple, compare: ['AAPL', 'MSFT'] })).toEqual({ kind: 'compare', list: 'AAPL, MSFT' });
  expect(loadStatus({ ...base, failed: true, company: apple, compare: ['MSFT'] })).toEqual({ kind: 'compare', list: 'MSFT' });
  expect(loadStatus({ ...base, loading: true, ticker: 'JPM', company: apple, compare: ['AAPL'] })).toEqual({ kind: 'company', sym: 'JPM' });
  expect(loadStatus({ ...base, company: apple, compare: [] })).toEqual({ kind: 'done', sym: 'AAPL', title: 'Apple Inc.' });
});
