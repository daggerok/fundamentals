/// <reference types="node" />
/// <reference lib="esnext" />
// The published cache as it was on one day, for the tests that expect exact numbers of the newest periods (TTM, the
// verdicts, the last column): SEC rows only get added, so what was filed later is left out and a data update does not
// turn them red (2026-12-26: the 10-Qs of NEE did). Only for tests, Parcel never bundles it
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** the day the expected numbers of the tests were checked on; moving it on means checking them again */
export const CHECKED_ON = '2026-12-26';

/** `value` with only the rows filed by `date`; rows without a filing date stay */
export const asOf = <T>(value: T, date: string = CHECKED_ON): T =>
  JSON.parse(JSON.stringify(value), (_, v) => (Array.isArray(v) ? v.filter((row) => !row?.filed || row.filed <= date) : v));

/** a file of data/fundamentals as it was on CHECKED_ON */
export const cachedAt = (name: string): any => asOf(JSON.parse(readFileSync(join(__dirname, '..', 'data', 'fundamentals', name), 'utf8')));
