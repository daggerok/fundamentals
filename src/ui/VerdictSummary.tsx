/// <reference lib="esnext" />
// The Overview card, first above the sections (owner 2026-12-04: "as an investor should easily and clearly have a vision
// if that stock is good or not or so so but have some problems in some areas"; Fable UI/UX): the company verdict and one
// sentence of its strong, so-so and weak areas, a chip per area (its glyph, its lead rows in the tooltip), up to three
// problem lines with the row and the reason, and the legend. A click on an area or a line goes to its chart
// (ui/goToMetric.ts). Business quality from the filings only, never the price (app/scorecard.ts)
import * as React from 'react';
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import type { AreaScore, Scorecard } from '../app/scorecard';
import { rowDef } from '../app/statements';
import { GLYPH } from '../app/verdict-look';
import { Card } from './Card';
import { Chip } from './Chip';
import { goToMetric } from './goToMetric';
import { rowLabel } from './rows';
import { VerdictGlyph } from './VerdictMark';
import { areaName, problemLine, scorecardHeadline, verdictReason, verdictWord } from './verdict-words';

const MUTED = 'text-slate-500 dark:text-slate-400';
const MAX_PROBLEMS = 3;

/** the name and the unit of a row as the page names it in `mode` */
function row(key: string, mode: Mode): { label: string; unit: string } {
  const def = rowDef(key)?.def;
  return { label: rowLabel(key, def?.label ?? key, mode), unit: def?.unit ?? '' };
}

/** the tooltip of an area chip: each lead row with its verdict and reason */
function areaTip(a: AreaScore, mode: Mode): string {
  return [
    `${areaName(a.area)}: ${verdictWord(a.verdict)}`,
    ...a.leads.map((l) => {
      const { label, unit } = row(l.key, mode);
      return `${GLYPH[l.result.verdict] || '·'} ${label}: ${verdictReason(l.result, unit)}`;
    }),
  ].join('\n');
}

/** where a click on an area goes: its worst row, else its first row with a verdict */
const target = (a: AreaScore): string | undefined => a.worst?.key ?? a.leads.find((l) => l.result.verdict !== 'none')?.key;

export function VerdictSummary({ sc, mode }: { sc: Scorecard; mode: Mode }) {
  const problems = sc.problems.filter((a) => a.worst).slice(0, MAX_PROBLEMS);
  return (
    <Card id="overview" title={`🧭 ${t('Overview')}`}>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1" data-overview-headline>
        {sc.verdict === 'none'
          ? <span className={MUTED}>{t('No verdict: fewer than 3 areas can be judged from the filings')}</span>
          : <><span className="text-lg"><VerdictGlyph verdict={sc.verdict} word /></span><span>{scorecardHeadline(sc)}</span></>}
      </p>
      <div className="flex flex-wrap gap-1.5" data-overview-areas>
        {sc.areas.map((a) => {
          const key = target(a);
          return (
            <Chip key={a.area} name={a.verdict === 'none' ? '·' : <VerdictGlyph verdict={a.verdict} />} value={areaName(a.area)} title={areaTip(a, mode)}
              onClick={key ? () => goToMetric(key) : undefined} data={`area-${a.area}`} />
          );
        })}
      </div>
      {problems.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm" data-overview-problems>
          {problems.map((a) => {
            const { label, unit } = row(a.worst!.key, mode);
            return (
              <li key={a.area}>
                <button type="button" className="inline-flex items-baseline gap-2 text-left hover:underline keys-focus:underline" onClick={() => goToMetric(a.worst!.key)}>
                  <VerdictGlyph verdict={a.worst!.result.verdict} />
                  <span>{problemLine(a, label, unit)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className={`text-xs ${MUTED}`} data-overview-legend>
        {`${GLYPH.good} ${t('Good')} · ${GLYPH.soso} ${t('So-so')} · ${GLYPH.weak} ${t('Weak')}. `}
        {t('Business quality from the filings, not the price; not investment advice')}
      </p>
    </Card>
  );
}
