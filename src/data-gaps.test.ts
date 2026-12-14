/// <reference types="bun" />
/// <reference types="node" />
import { expect, test } from 'bun:test';
import { cacheCompanies } from '../scripts/data-gaps';
import { gapsReport } from './app/gaps';

const run = (): string => {
  const log = console.log;
  console.log = () => {};
  try {
    return gapsReport(cacheCompanies());
  } finally {
    console.log = log;
  }
};

test('the gaps report is built from the whole cache and is deterministic', () => {
  const text = run();
  expect(text).toContain('## Interior gaps');
  expect(text).toBe(run());
}, 120000);
