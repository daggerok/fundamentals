/// <reference lib="esnext" />
// The mark of a chart that draws its own choice instead of the navbar's (app/overrides.ts, owner 2026-12-03: "we may
// want to change it on a card view specifically for that metric"): the chosen word as a small chip next to the latest
// value, its tip says the navbar resets it. One component for every per-chart option of the big view
// (rules/reusable-components.md)
import * as React from 'react';
import { t } from '../app/i18n';

export function OwnChoiceMark({ text }: { text: string }) {
  return (
    <span className="cursor-help whitespace-nowrap rounded border border-amber-300 bg-amber-50 px-1 text-[0.85em] font-medium leading-tight text-amber-800 dark:border-amber-500/50 dark:bg-amber-400/10 dark:text-amber-300"
      title={t('Own choice of this chart, the navbar resets it')} data-own-choice={text}>
      {text}
    </span>
  );
}
