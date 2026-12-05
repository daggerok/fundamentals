/// <reference lib="esnext" />
// The company verdict in the company header as a control, not a grey fact (Fable UI/UX spec 2026-12-04): a pill in the
// verdict's colours with the glyph, the word, the problem areas and a chevron that turns while the verdict panel is
// open; a click opens or closes it. With no verdict it stays, grey (controls always shown)
import * as React from 'react';
import { t } from '../app/i18n';
import type { Scorecard } from '../app/scorecard';
import { verdictColor } from '../app/verdict-look';
import { VerdictGlyph } from './VerdictMark';
import { problemAreas, scorecardHeadline } from './verdict-words';

export function VerdictChip({ sc, open, onToggle }: { sc: Scorecard; open: boolean; onToggle: () => void }) {
  const v = sc.verdict;
  const c = verdictColor(v);
  const problems = problemAreas(sc);
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls="verdict-wrap"
      title={[t('Why: the five areas behind the verdict'), v === 'none' ? '' : scorecardHeadline(sc)].filter(Boolean).join('\n')}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap outline-none transition-[filter,border-color] hover:brightness-95 keys-focus:border-[var(--brand-ring)] dark:hover:brightness-125"
      style={{ background: c.fill, borderColor: `color-mix(in srgb, ${c.line} 35%, transparent)`, color: c.ink }} data-chip="verdict">
      {v === 'none' ? <span>{t('No verdict')}</span> : <VerdictGlyph verdict={v} word />}
      {problems && <span className="font-normal text-slate-600 dark:text-slate-300">{problems}</span>}
      <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-3 transition-transform duration-300 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
    </button>
  );
}
