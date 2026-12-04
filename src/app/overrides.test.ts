/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { cleanOverrides, effective, hasOverride, layered, setGlobal, setOverride } from './overrides';

const isLine = (v: unknown): v is 'Q' | 'TTM' => v === 'Q' || v === 'TTM';

test('effective: the override of the id, else the global value', () => {
  expect(effective('TTM', {}, 'Revenues')).toBe('TTM');
  expect(effective('TTM', { Revenues: 'Q' }, 'Revenues')).toBe('Q');
  expect(effective('TTM', { Revenues: 'Q' }, 'NetIncomeLoss')).toBe('TTM');
  // an inherited name is no override
  expect(effective('TTM', {}, 'toString')).toBe('TTM');
  expect(hasOverride({}, 'constructor')).toBe(false);
});

test('setOverride changes only its id; the global value as a choice removes the override', () => {
  const a = setOverride(layered<'Q' | 'TTM'>('TTM'), 'Revenues', 'Q');
  expect(a).toEqual({ global: 'TTM', overrides: { Revenues: 'Q' } });
  const b = setOverride(a, 'NetIncomeLoss', 'Q');
  expect(b.overrides).toEqual({ Revenues: 'Q', NetIncomeLoss: 'Q' });
  expect(setOverride(b, 'Revenues', 'TTM').overrides).toEqual({ NetIncomeLoss: 'Q' });
  // the state it came from stays as it was
  expect(a.overrides).toEqual({ Revenues: 'Q' });
});

test('setGlobal clears every override, also with the same value', () => {
  const s = setOverride(setOverride(layered<'Q' | 'TTM'>('TTM'), 'Revenues', 'Q'), 'Assets', 'Q');
  expect(setGlobal(s, 'Q')).toEqual({ global: 'Q', overrides: {} });
  expect(setGlobal(s, 'TTM')).toEqual({ global: 'TTM', overrides: {} });
});

test('cleanOverrides keeps valid entries only', () => {
  expect(cleanOverrides({ Revenues: 'Q', Assets: 'monthly', NetIncomeLoss: 'TTM', '': 'Q' }, isLine)).toEqual({ Revenues: 'Q', NetIncomeLoss: 'TTM' });
  for (const junk of [null, undefined, 'Q', 3, ['Q']]) expect(cleanOverrides(junk, isLine)).toEqual({});
});
