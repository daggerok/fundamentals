/// <reference lib="esnext" />
// The verdict on the title line of the verdict panel (owner 2026-12-04: "that should be oneliner"): the glyph and word,
// then the strong, so-so and weak areas, cut with … from sm up (the whole sentence in its title); on a phone the areas
// take a line of their own under the title
import * as React from 'react';
import { t } from '../app/i18n';
import type { Scorecard } from '../app/scorecard';
import { VerdictGlyph } from './VerdictMark';
import { scorecardHeadline } from './verdict-words';

export function VerdictHead({ sc }: { sc: Scorecard }) {
  if (sc.verdict === 'none') return <span className="text-sm text-slate-500 dark:text-slate-400" data-verdict-head="none">{t('No verdict: fewer than 3 areas can be judged from the filings')}</span>;
  const headline = scorecardHeadline(sc);
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 sm:flex-nowrap" data-verdict-head={sc.verdict}>
      <span className="text-base"><VerdictGlyph verdict={sc.verdict} word /></span>
      <span className="min-w-0 text-sm text-slate-600 max-sm:basis-full sm:truncate dark:text-slate-300" title={headline}>{headline}</span>
    </span>
  );
}
