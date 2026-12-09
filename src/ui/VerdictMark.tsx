/// <reference lib="esnext" />
// The glyph of a verdict (owner 2026-12-04, Fable UI/UX: the colour is never the only sign): ✓ good, ≈ so-so, ! weak, in
// the verdict's ink, the reason, the period and the rule in its tooltip (ui/TipAnchor.tsx). One component for the chart tile and the table row (the glyph), the big
// view of a chart, the company chip and the Overview card (the glyph with its word); no verdict draws nothing
// (rules/reusable-components.md)
import * as React from 'react';
import type { Verdict, VerdictResult } from '../app/verdict';
import type { Rule } from '../app/verdict-rules';
import { GLYPH, verdictColor } from '../app/verdict-look';
import { TipAnchor } from './TipAnchor';
import { explainLines, explainVerdict } from './verdict-explain';
import { verdictWord } from './verdict-words';

/** a verdict's glyph, with its word when `word` (else the word only for a screen reader) */
export function VerdictGlyph({ verdict, word = false }: { verdict: Verdict; word?: boolean }) {
  if (verdict === 'none') return null;
  return (
    <span className="inline-flex flex-none items-baseline gap-1 whitespace-nowrap font-semibold" style={{ color: verdictColor(verdict).ink }} data-verdict={verdict}>
      <span aria-hidden="true">{GLYPH[verdict]}</span>
      {word ? <span>{verdictWord(verdict)}</span> : <span className="sr-only">{verdictWord(verdict)}</span>}
    </span>
  );
}

/** the lines of a verdict's explanation as a tooltip body: the verdict and its reason first, the basis and the rule muted */
export function VerdictExplained({ result, rule, unit }: { result: VerdictResult; rule?: Rule; unit: string }) {
  const [head, ...rest] = explainLines(result, rule, unit);
  return (
    <>
      <span className="font-semibold" style={{ color: verdictColor(result.verdict).ink }} data-verdict-explain="head">{head}</span>
      {rest.map((line, i) => <span key={i} className="text-slate-500 dark:text-slate-400" data-verdict-explain={i ? 'rule' : 'basis'}>{line}</span>)}
    </>
  );
}

/**
 * the glyph of a row's verdict; its tooltip (hover, a key focus, a tap) says why: the reason with its numbers, the period
 * it was judged on and the rule's thresholds. `note`: the basis in small muted text next to the glyph, for a chart that
 * draws another period than the verdict was judged on (ui/verdict-explain.ts basisNote)
 */
export function VerdictMark({ result, unit, rule, word = false, note = '' }: { result: VerdictResult | undefined; unit: string; rule?: Rule; word?: boolean; note?: string }) {
  if (!result || result.verdict === 'none') return null;
  return (
    <TipAnchor tip={<VerdictExplained result={result} rule={rule} unit={unit} />} label={explainVerdict(result, rule, unit)} className="inline-flex items-baseline gap-1 whitespace-nowrap" data-verdict-mark={result.verdict}>
      <VerdictGlyph verdict={result.verdict} word={word} />
      {note && <span className="text-[0.85em] font-normal text-slate-500 dark:text-slate-400" data-verdict-basis>{note}</span>}
    </TipAnchor>
  );
}
