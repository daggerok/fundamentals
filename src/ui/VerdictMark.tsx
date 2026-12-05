/// <reference lib="esnext" />
// The glyph of a verdict (owner 2026-12-04, Fable UI/UX: the colour is never the only sign): ✓ good, ≈ so-so, ! weak, in
// the verdict's ink, the reason in its tooltip. One component for the chart tile and the table row (the glyph), the big
// view of a chart, the company chip and the Overview card (the glyph with its word); no verdict draws nothing
// (rules/reusable-components.md)
import * as React from 'react';
import type { Verdict, VerdictResult } from '../app/verdict';
import { GLYPH, verdictColor } from '../app/verdict-look';
import { t } from '../app/i18n';
import { verdictTip, verdictWord } from './verdict-words';

/** a verdict's glyph, with its word when `word` (else the word only for a screen reader) */
export function VerdictGlyph({ verdict, word = false, title }: { verdict: Verdict; word?: boolean; title?: string }) {
  if (verdict === 'none') return null;
  return (
    <span className={`inline-flex flex-none items-baseline gap-1 whitespace-nowrap font-semibold ${title ? 'cursor-help' : ''}`} style={{ color: verdictColor(verdict).ink }}
      title={title} data-verdict={verdict}>
      <span aria-hidden="true">{GLYPH[verdict]}</span>
      {word ? <span>{verdictWord(verdict)}</span> : <span className="sr-only">{verdictWord(verdict)}</span>}
    </span>
  );
}

/** the head of a section card: how many of its charts are weak (else so-so) */
export function VerdictCount({ count }: { count: { verdict: 'weak' | 'soso'; n: number } | null }) {
  if (!count) return null;
  const title = count.verdict === 'weak' ? t('Weak charts in this section: {n}', { n: count.n }) : t('So-so charts in this section: {n}', { n: count.n });
  return (
    <span className="inline-flex items-baseline gap-1 text-sm font-semibold whitespace-nowrap" style={{ color: verdictColor(count.verdict).ink }} title={title} data-section-verdicts={count.verdict}>
      <span aria-hidden="true">{GLYPH[count.verdict]}</span>
      <span aria-hidden="true">{count.n}</span>
      <span className="sr-only">{title}</span>
    </span>
  );
}

/** the glyph of a row's verdict with its reason and basis as the tooltip */
export function VerdictMark({ result, unit, word = false }: { result: VerdictResult | undefined; unit: string; word?: boolean }) {
  if (!result || result.verdict === 'none') return null;
  return <VerdictGlyph verdict={result.verdict} word={word} title={verdictTip(result, unit)} />;
}
