/// <reference lib="esnext" />
// The mark of a chart that draws its own choice instead of the navbar's (app/overrides.ts, owner 2026-12-03: "we may
// want to change it on a card view specifically for that metric"): the chosen word as a small chip next to the latest
// value, its tip says the navbar resets it. One component for every per-chart option of the big view
// (rules/reusable-components.md). Slate, not amber: amber is the so-so verdict (app/verdict-look.ts)
import * as React from 'react';
import { t } from '../app/i18n';

export function OwnChoiceMark({ text }: { text: string }) {
  return (
    <span className="cursor-help whitespace-nowrap rounded border border-slate-300 bg-slate-50 px-1 text-[0.85em] font-medium leading-tight text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
      title={t('Own choice of this chart, the navbar resets it')} data-own-choice={text}>
      {text}
    </span>
  );
}
