/// <reference lib="esnext" />
// Stars and n/all of a set of charts (owner 2026-12-04, the look of tradingview Oh my Value.pine: "AAPL ★★★★ 14/18 (78%)"):
// filled stars only, at least one, then the points of its charts over the charts judged and the percent, on a badge in
// the colour of its band (app/scorecard.ts starScore). One component for a section card's head, the company header, the
// verdict panel's title line and an area of the panel (rules/reusable-components.md); the count of strong, so-so and weak
// charts is its title and, for a screen reader, its name. Nothing when no chart has a verdict
import * as React from 'react';
import { t } from '../app/i18n';
import type { StarScore } from '../app/scorecard';
import { verdictColor } from '../app/verdict-look';

/** 8, 7.5: a so-so chart is half a point */
const points = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function Stars({ score, what, data }: { score: StarScore | null; what: string; data?: string }) {
  if (!score) return null;
  const c = verdictColor(score.band);
  const name = t('{what}: {stars} of 5 stars, {n} of {all} points ({pct}%): {good} strong, {soso} so-so, {weak} weak; a so-so chart counts half', {
    what, stars: score.stars, n: points(score.n), all: score.all, pct: score.pct, good: score.good, soso: score.soso, weak: score.weak,
  });
  return (
    <span role="img" aria-label={name} title={name}
      className="inline-flex flex-none cursor-help items-baseline gap-1.5 whitespace-nowrap rounded-full border px-2 py-px text-xs font-semibold leading-5"
      style={{ background: c.fill, borderColor: `color-mix(in srgb, ${c.line} 35%, transparent)`, color: c.ink }} data-stars={data ?? score.stars} data-band={score.band}>
      <span aria-hidden="true" className="tracking-[-0.05em]">{'★'.repeat(score.stars)}</span>
      <span aria-hidden="true" className="num">{points(score.n)}/{score.all}</span>
      <span aria-hidden="true" className="num font-normal opacity-80">({score.pct}%)</span>
    </span>
  );
}
