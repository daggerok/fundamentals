/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { edgarUrl, isLocalHost, loadErrorKind, shouldProbeLocal } from './load-error';

const company = { listed: true, cacheMiss: false, probed: false, statuses: [] as number[] };

test('a failed company load says why: unknown ticker, not cached, proxy down, SEC refused, no facts', () => {
  expect(loadErrorKind({ ...company, listed: false, cacheMiss: true })).toBe('unknown-ticker');
  // a hosted page in CACHE mode does not ask the proxies: the company is simply not in the published cache
  expect(loadErrorKind({ ...company, cacheMiss: true })).toBe('not-cached');
  // nobody answered: the proxy is not running, also after a cache miss on a local host
  expect(loadErrorKind({ ...company, cacheMiss: true, probed: true })).toBe('proxy-down');
  expect(loadErrorKind({ ...company, probed: true })).toBe('proxy-down');
  // a proxy answered for SEC with 403 or 429, next to proxies that did not answer at all
  expect(loadErrorKind({ ...company, probed: true, statuses: [403] })).toBe('sec-refused');
  expect(loadErrorKind({ ...company, probed: true, statuses: [404, 429] })).toBe('sec-refused');
  // a proxy answered 404: SEC has no companyfacts for this CIK
  expect(loadErrorKind({ ...company, probed: true, statuses: [404] })).toBe('no-facts');
  expect(loadErrorKind({ ...company, empty: true })).toBe('no-facts');
  expect(loadErrorKind(company)).toBe('other');
});

test('a failed ticker list says so, or that the proxy is down when it was asked', () => {
  const list = { ...company, list: true };
  expect(loadErrorKind(list)).toBe('no-list');
  expect(loadErrorKind({ ...list, probed: true })).toBe('proxy-down');
  expect(loadErrorKind({ ...list, probed: true, statuses: [429] })).toBe('sec-refused');
  expect(loadErrorKind({ ...list, probed: true, statuses: [500] })).toBe('other');
});

test('local hosts are the machine itself, a hosted page is anything else', () => {
  ['localhost', '127.0.0.1', '0.0.0.0', '[::1]', 'mac.local', 'app.localhost', 'LOCALHOST'].forEach((h) => expect(isLocalHost(h)).toBe(true));
  ['daggerok.github.io', 'example.com', '192.168.1.5', 'localhost.example.com'].forEach((h) => expect(isLocalHost(h)).toBe(false));
});

test('a hosted page in CACHE mode asks the local proxies only when the visitor set a proxy URL', () => {
  expect(shouldProbeLocal('daggerok.github.io', 'cache', false)).toBe(false);
  expect(shouldProbeLocal('daggerok.github.io', 'cache', true)).toBe(true);
  // LIVE was chosen by the visitor; a local host may run the proxies
  expect(shouldProbeLocal('daggerok.github.io', 'live', false)).toBe(true);
  expect(shouldProbeLocal('127.0.0.1', 'cache', false)).toBe(true);
  expect(shouldProbeLocal('localhost', 'live', false)).toBe(true);
});

test('the EDGAR link takes the CIK without its leading zeros', () => {
  expect(edgarUrl('0001467858')).toBe('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=1467858');
});
