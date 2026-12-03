/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { attempt } from './attempt';

test('a step that works gives its value; one that throws gives the error, a thrown non-Error as an Error', () => {
  expect(attempt(() => 42)).toEqual({ value: 42, error: null });
  const failed = attempt<number>(() => { throw new TypeError('bad facts'); });
  expect(failed.value).toBeNull();
  expect(failed.error).toBeInstanceOf(TypeError);
  expect(failed.error?.message).toBe('bad facts');
  const odd = attempt<number>(() => { throw 'odd'; });
  expect(odd.error).toBeInstanceOf(Error);
  expect(odd.error?.message).toBe('odd');
});
