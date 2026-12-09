/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { EMBED_PREFS_KEY, addressChoice, loadEmbedChoice, saveEmbedChoice } from './embed-prefs';
import { readEmbed } from './embed';

const store = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), keys: () => [...m.keys()] };
};

test('the address is the default: annual charts, p=Q is the quarters with the TTM line, v=T the table', () => {
  expect(addressChoice(readEmbed('?t=MA&embed=1')!)).toEqual({ period: 'Y', view: 'C' });
  expect(addressChoice(readEmbed('?t=MA&embed=1&p=Q&v=T')!)).toEqual({ period: 'TTM', view: 'T' });
  expect(addressChoice(readEmbed('?t=MA&embed=1&p=I')!)).toEqual({ period: 'Q', view: 'C' });
});

test('a saved choice wins over the address, field by field; junk keeps the address value', () => {
  const base = { period: 'Y', view: 'C' } as const;
  expect(loadEmbedChoice(store({ [EMBED_PREFS_KEY]: '{"period":"Q","view":"T"}' }), base)).toEqual({ period: 'Q', view: 'T' });
  expect(loadEmbedChoice(store({ [EMBED_PREFS_KEY]: '{"period":"X","view":"T"}' }), base)).toEqual({ period: 'Y', view: 'T' });
  expect(loadEmbedChoice(store({ [EMBED_PREFS_KEY]: 'not json' }), base)).toEqual(base);
  expect(loadEmbedChoice(store(), base)).toEqual(base);
  expect(loadEmbedChoice(undefined, base)).toEqual(base);
});

test('saving writes the one prefixed key and nothing else', () => {
  const s = store();
  saveEmbedChoice(s, { period: 'TTM', view: 'T' });
  expect(s.keys()).toEqual(['fundamentals.embed']);
  expect(JSON.parse(s.getItem('fundamentals.embed')!)).toEqual({ period: 'TTM', view: 'T' });
});
