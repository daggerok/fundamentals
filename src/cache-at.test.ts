/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { asOf, CHECKED_ON } from './cache-at';

test('only the rows filed by the day stay, the day itself included; anything without a filing date is kept', () => {
  const rows = [{ val: 1, filed: '2026-07-24' }, { val: 2, filed: CHECKED_ON }, { val: 3, filed: '2027-02-01' }];
  const doc = { sic: '4911', tags: ['a', null], facts: { 'us-gaap': { Assets: { units: { USD: rows } } } } };
  const kept = (d: typeof doc) => d.facts['us-gaap'].Assets.units.USD.map((r) => r.val);
  expect(kept(asOf(doc))).toEqual([1, 2]);
  expect(kept(asOf(doc, '2026-07-24'))).toEqual([1]);
  expect(asOf(doc)).toMatchObject({ sic: '4911', tags: ['a', null] });
  // the document itself is not changed
  expect(rows).toHaveLength(3);
});
