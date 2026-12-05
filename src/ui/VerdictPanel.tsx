/// <reference lib="esnext" />
// The body of the verdict panel, a slide-down panel like Settings (owner 2026-12-04: "that panel should be slided down
// similarly to settings when we click somewhere"; Fable UI/UX spec reports/2026-12-04-fundamentals-verdict-panel-spec.ru.md):
// master and detail. The five areas on the left (a row of pills on a phone), the lead charts of the chosen one on the
// right, so every chart behind the verdict is one click away and the page never scrolls blindly; the legend and the
// disclaimer under both. Business quality from the filings only (app/scorecard.ts)
import * as React from 'react';
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import type { Processed } from '../app/process';
import type { Area, Scorecard } from '../app/scorecard';
import type { VerdictResult } from '../app/verdict';
import { AreaDetail } from './AreaDetail';
import { AreaRow } from './AreaRow';
import type { ProcIn } from './ChartGrid';
import { onTabKey } from './radioKeys';
import { VerdictGlyph } from './VerdictMark';

export function VerdictPanel({ sc, area, onArea, pd, mode, procIn, avail, verdictFor, onGo }: {
  sc: Scorecard;
  /** the chosen area (App keeps it until another company) */
  area: Area;
  onArea: (a: Area) => void;
  pd: Processed;
  mode: Mode;
  procIn: ProcIn;
  avail: { interim: boolean; quarterly: boolean };
  verdictFor: (key: string) => VerdictResult;
  onGo: (key: string) => void;
}) {
  const chosen = sc.areas.find((a) => a.area === area) ?? sc.areas[0];
  return (
    <div className="grid gap-x-6 gap-y-4 md:grid-cols-[19rem_minmax(0,1fr)]" data-verdict-panel>
      <div role="tablist" aria-label={t('Areas')} onKeyDown={onTabKey} className="scrollbar-hidden flex gap-1.5 overflow-x-auto md:flex-col md:gap-0.5 md:self-start md:overflow-visible">
        {sc.areas.map((a) => <AreaRow key={a.area} a={a} selected={a.area === chosen?.area} onSelect={() => onArea(a.area)} />)}
      </div>
      {chosen && <AreaDetail a={chosen} pd={pd} mode={mode} procIn={procIn} avail={avail} verdictFor={verdictFor} onGo={onGo} />}
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-slate-200 pt-3 text-xs leading-5 text-slate-500 md:col-span-2 dark:border-slate-700 dark:text-slate-400" data-verdict-legend>
        <VerdictGlyph verdict="good" word />
        <VerdictGlyph verdict="soso" word />
        <VerdictGlyph verdict="weak" word />
        <span className="sm:ml-auto">{t('Business quality from the filings, not the price; not investment advice')}</span>
      </p>
    </div>
  );
}
