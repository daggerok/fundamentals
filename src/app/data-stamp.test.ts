/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { dataStamp } from './data-stamp';

const filing = { filed: '2026-11-01', form: '10-K', end: '2026-09-26' };

test('cache with a fetch time: the filing in the chip, the fetch time kept', () => {
  expect(dataStamp(filing, 'cache', '2026-12-05T04:55:18.225402+00:00')).toEqual({
    source: 'cache',
    value: 'SEC 10-K 2026-11-01',
    fetchedAt: '2026-12-05T04:55:18.225402+00:00',
    filing,
  });
});

test('cache without a fetch time: no fetch time is invented', () => {
  expect(dataStamp(filing, 'cache').fetchedAt).toBeNull();
  expect(dataStamp(filing, 'cache', 'not a date').fetchedAt).toBeNull();
});

test('live: the fetch time is now', () => {
  const s = dataStamp({ filed: '2026-11-01', form: '10-K' }, 'live', undefined, () => new Date('2026-12-05T10:00:00Z'));
  expect(s.source).toBe('live');
  expect(s.fetchedAt).toBe('2026-12-05T10:00:00.000Z');
  expect(s.filing).toEqual({ form: '10-K', filed: '2026-11-01' });
});

test('no dated fact: an empty value, the source and the fetch time stay', () => {
  expect(dataStamp(null, 'cache', '2026-12-05T04:55:18Z')).toEqual({ source: 'cache', value: '', fetchedAt: '2026-12-05T04:55:18Z', filing: null });
});

test('a filing without a form leaves the form out of the text', () => {
  expect(dataStamp({ filed: '2026-11-01', form: '' }, 'cache').value).toBe('SEC 2026-11-01');
});
