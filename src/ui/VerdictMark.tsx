/// <reference lib="esnext" />
// The glyph of a verdict (owner 2026-12-04, Fable UI/UX: the colour is never the only sign): ✓ good, ≈ so-so, ! weak, in
// the verdict's ink, the reason and the basis in its tooltip. One component for the chart tile and the table row (the
// glyph), and the big view of a chart (the glyph with its word); no verdict draws nothing (rules/reusable-components.md)
import * as React from 'react';
import type { VerdictResult } from '../app/verdict';
import { GLYPH, verdictColor } from '../app/verdict-look';
import { verdictTip, verdictWord } from './verdict-words';

export function VerdictMark({ result, unit, word = false }: { result: VerdictResult | undefined; unit: string; word?: boolean }) {
  if (!result || result.verdict === 'none') return null;
  const tip = verdictTip(result, unit);
  return (
    <span className="inline-flex flex-none cursor-help items-baseline gap-1 whitespace-nowrap font-semibold" style={{ color: verdictColor(result.verdict).ink }}
      title={tip} data-verdict={result.verdict}>
      <span aria-hidden="true">{GLYPH[result.verdict]}</span>
      {word ? <span>{verdictWord(result.verdict)}</span> : <span className="sr-only">{verdictWord(result.verdict)}</span>}
    </span>
  );
}
