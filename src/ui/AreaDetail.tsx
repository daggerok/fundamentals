/// <reference lib="esnext" />
// The detail of the area chosen in the verdict panel (Fable UI/UX spec 2026-12-04, owner: "how I suppose to see click on
// others? where they are?"): the area's lead charts together, wherever their sections are, as real chart tiles with ⤢
// and their own period, each with its verdict and reason under it and "Show on the page", the one signed jump to the
// chart of the page. A lead row with no data keeps a tile that says why, so no row of the area goes missing
import * as React from 'react';
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import { hasValues, type Processed } from '../app/process';
import { AREA_WEIGHT, starScore, type AreaScore } from '../app/scorecard';
import { Stars } from './Stars';
import { rowDef, sectionsFor } from '../app/statements';
import type { VerdictResult } from '../app/verdict';
import { ChartGrid, type ProcIn } from './ChartGrid';
import { BOX } from './MetricChart';
import { shownRow, type ShownMetric } from './rows';
import { VerdictGlyph } from './VerdictMark';
import { areaName, basisShort, verdictReason } from './verdict-words';
import { metricName } from './words';

const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3';

export function AreaDetail({ a, pd, mode, procIn, avail, verdictFor, onGo }: {
  a: AreaScore;
  pd: Processed;
  mode: Mode;
  procIn: ProcIn;
  avail: { interim: boolean; quarterly: boolean };
  verdictFor: (key: string) => VerdictResult;
  /** closes the panel and goes to the chart of the page (ui/goToMetric.ts) */
  onGo: (key: string) => void;
}) {
  const sections = sectionsFor(pd.industry.kind);
  const rows = a.leads.map((l) => {
    const found = rowDef(l.key);
    const section = sections.find((s) => [...s.metrics, ...(s.computed || [])].some((m) => m.key === l.key));
    return { key: l.key, result: l.result, row: found ? { ...shownRow(found.def, found.computed, pd, mode, verdictFor), section: section?.color } : null };
  });
  const charts = rows.filter((r) => r.row && hasValues(r.row.series)).map((r) => r.row!) as ShownMetric[];
  const empty = rows.filter((r) => !r.row || !hasValues(r.row.series));
  const why = (m: ShownMetric) => (m.verdict ? `${verdictReason(m.verdict, m.unit)} ${basisShort(m.verdict)}`.trim() : '');
  return (
    <div role="tabpanel" id="verdict-area" aria-labelledby={`verdict-tab-${a.area}`} className="flex min-w-0 flex-col gap-3" data-area-detail={a.area}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        {a.verdict === 'none' ? <span className="text-slate-500 dark:text-slate-400">{t('No verdict')}</span> : <VerdictGlyph verdict={a.verdict} word />}
        <span className="font-semibold">{areaName(a.area)}</span>
        <Stars score={starScore(a.leads.map((l) => l.result.verdict))} what={areaName(a.area)} data="area" lines={charts} />
        <span className="ml-auto text-xs text-slate-500 dark:text-slate-400">{t('Weight in the company verdict: {w}%', { w: AREA_WEIGHT[a.area] })}</span>
      </div>
      <ChartGrid metrics={charts} mode={mode} color="emerald" avail={avail} procIn={procIn} className={GRID} anchors={false}
        footer={(m) => (
          <div className="flex flex-col gap-0.5 px-1 text-xs leading-5" data-area-reason={m.key}>
            <span className="flex flex-wrap items-baseline gap-x-1.5">{m.verdict && <VerdictGlyph verdict={m.verdict.verdict} word />}<span>{why(m)}</span></span>
            <button type="button" className="w-fit font-semibold text-[var(--brand-strong)] outline-none hover:underline keys-focus:underline" onClick={() => onGo(m.key)} data-go={m.key}>
              {t('Show on the page')}
            </button>
          </div>
        )}
        after={empty.map((r) => (
          <div key={r.key} className={`flex flex-col gap-1 self-start rounded-lg border p-3 text-xs ${BOX}`} data-area-empty={r.key}>
            <span className="text-sm font-medium">{metricName(r.key) ?? rowDef(r.key)?.def.label ?? r.key}</span>
            <span className="text-slate-500 dark:text-slate-400">{verdictReason(r.result, rowDef(r.key)?.def.unit ?? '')}</span>
          </div>
        ))} />
    </div>
  );
}
