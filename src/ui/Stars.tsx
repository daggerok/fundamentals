/// <reference lib="esnext" />
// Stars and n/all of a set of charts (owner 2026-12-04, the look of tradingview Oh my Value.pine: "AAPL ★★★★ 14/18 (78%)"):
// filled stars only, at least one, then the points of its charts over the charts judged and the percent, on a badge in
// the colour of its band (app/scorecard.ts starScore). One component for a section card's head, the company header, the
// verdict panel's title line and an area of the panel (rules/reusable-components.md); the count of strong, so-so and weak
// charts is its name for a screen reader and the head of its tooltip, which lists the judged charts (ui/TipAnchor.tsx). Nothing when no chart has a verdict
import * as React from 'react';
import { t } from '../app/i18n';
import type { StarScore } from '../app/scorecard';
import type { Verdict, VerdictResult } from '../app/verdict';
import { GLYPH, verdictColor } from '../app/verdict-look';
import { TipAnchor } from './TipAnchor';
import { basisShort, verdictReason } from './verdict-words';

/** 8, 7.5: a so-so chart is half a point */
const points = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** a judged chart of the set the stars count: its name, unit and verdict (ui/rows.ts ShownMetric has all three) */
export type StarLine = { key: string; label: string; unit: string; verdict?: VerdictResult };

const RANK: Record<Verdict, number> = { good: 0, soso: 1, weak: 2, none: 3 };

/** the judged charts, strong first, then so-so, then weak; the order within a band is the page's */
export const starLines = (metrics: readonly StarLine[]): StarLine[] =>
  metrics.filter((m) => m.verdict && m.verdict.verdict !== 'none').sort((a, b) => RANK[a.verdict!.verdict] - RANK[b.verdict!.verdict]);

export function Stars({ score, what, data, lines }: { score: StarScore | null; what: string; data?: string; lines?: readonly StarLine[] }) {
  if (!score) return null;
  const c = verdictColor(score.band);
  const name = t('{what}: {stars} of 5 stars, {n} of {all} points ({pct}%): {good} strong, {soso} so-so, {weak} weak; a so-so chart counts half', {
    what, stars: score.stars, n: points(score.n), all: score.all, pct: score.pct, good: score.good, soso: score.soso, weak: score.weak,
  });
  const tip = (
    <>
      <span className="font-semibold" data-stars-tip="head">{name}</span>
      {lines && starLines(lines).map((m) => (
        <span key={m.key} className="flex items-baseline gap-1.5" data-stars-line={m.key}>
          <span className="flex-none font-semibold" style={{ color: verdictColor(m.verdict!.verdict).ink }} aria-hidden="true">{GLYPH[m.verdict!.verdict]}</span>
          <span><span className="font-medium">{m.label}</span>: {verdictReason(m.verdict!, m.unit)} {basisShort(m.verdict!)}</span>
        </span>
      ))}
      <span className="text-slate-500 dark:text-slate-400" data-stars-tip="rule">{t('A strong chart is 1 point, a so-so one half, a weak one 0. 70% and above is good (green), under 40% weak (red), between so-so (yellow)')}</span>
    </>
  );
  return (
    <TipAnchor tip={tip} label={name} width={400}
      className="inline-flex flex-none items-baseline gap-1.5 whitespace-nowrap rounded-full border px-2 py-px text-xs font-semibold leading-5"
      style={{ background: c.fill, borderColor: `color-mix(in srgb, ${c.line} 35%, transparent)`, color: c.ink }} data-stars={data ?? score.stars} data-band={score.band}>
      <span aria-hidden="true" className="tracking-[-0.05em]">{'★'.repeat(score.stars)}</span>
      <span aria-hidden="true" className="num">{points(score.n)}/{score.all}</span>
      <span aria-hidden="true" className="num font-normal opacity-80">({score.pct}%)</span>
    </TipAnchor>
  );
}
