/// <reference types="bun" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { GLYPH, isColourBy, lineColor, sectionColor, verdictColor } from './verdict-look';

test('by verdict: good in the palette brand, so-so with a darker ink for text, no verdict grey; by section as before', () => {
  expect(verdictColor('good')).toEqual({ line: 'var(--verdict-good)', fill: 'var(--verdict-good-fill)', ink: 'var(--verdict-good)' });
  expect(verdictColor('soso').ink).toBe('var(--verdict-soso-ink)');
  expect(lineColor('weak', 'verdict', 'blue').line).toBe('var(--verdict-weak)');
  expect(lineColor('none', 'verdict', 'blue').line).toBe('var(--verdict-none)');
  expect(lineColor('weak', 'section', 'blue')).toEqual(sectionColor('blue'));
  // Compare draws no verdict: the section's colour
  expect(lineColor(undefined, 'verdict', 'purple').line).toBe('var(--chart-purple)');
  expect(sectionColor('pink').line).toBe('var(--chart-emerald)');
});

test('a glyph for each verdict but none; the choice is cleaned', () => {
  expect(GLYPH).toEqual({ good: '✓', soso: '≈', weak: '!', none: '' });
  expect([isColourBy('verdict'), isColourBy('section'), isColourBy('rainbow')]).toEqual([true, true, false]);
});
