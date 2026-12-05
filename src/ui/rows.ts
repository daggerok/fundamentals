/// <reference lib="esnext" />
// The name and the formula of a statement row, shared by the section cards and the provenance tooltip of a cell (moved
// out of main.tsx, UI review U34)
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import type { MetricSource, Point } from '../app/process';
import type { VerdictResult } from '../app/verdict';
import { TTM_RATIOS, type MetricDef } from '../app/statements';
import { metricName, metricTip } from './words';

/** Row names after the metric name: Q mode return ratios are on the trailing twelve months, Y mode ones on average balances (F6). */
export function rowLabel(key: string, fallback: string, mode: Mode): string {
  const name = metricName(key) ?? fallback;
  if (!TTM_RATIOS.has(key)) return name;
  if (mode === 'Q') return `${name} (${t('TTM')})`;
  if (mode === 'Y') return `${name} (${t('avg')})`;
  return name;
}

/** The formula of a row, its tooltip: `tip.<key>.<mode>` first, then `tip.<key>`; Q mode return ratios say TTM. */
export function rowTip(key: string, mode: Mode): string | undefined {
  if (mode === 'Q' && TTM_RATIOS.has(key)) return t('Net income of the last 4 quarters over the average of the opening and closing balance');
  return metricTip(key, mode);
}

/** a row of a section as the cards draw it: its definition, its cells, the unit source and the name and formula of the
 * mode; `color` marks a company's row in Compare mode */
export type ShownMetric = MetricDef & { /** the name before rowLabel gave it the words of the mode (a chart in its own period names itself again) */ name?: string; series: Point[]; source?: MetricSource; tip?: string; color?: string; /** Q mode: the TTM line of its chart (Processed.ttmSeries) */ ttm?: Point[]; /** its verdict (app/verdict.ts), none in Compare */ verdict?: VerdictResult };
