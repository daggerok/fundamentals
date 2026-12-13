/// <reference lib="esnext" />
// The name and the formula of a statement row, shared by the section cards and the provenance tooltip of a cell (moved
// out of main.tsx, UI review U34)
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import { hasValues, type MetricSource, type Point, type Processed } from '../app/process';
import type { Verdict, VerdictResult } from '../app/verdict';
import { ruleOf, type Rule } from '../app/verdict-rules';
import { sectionsFor, TTM_RATIOS, type MetricDef, type SectionDef } from '../app/statements';
import { metricHint, metricName } from './words';

/** Row names after the metric name: Q mode return ratios are on the trailing twelve months, Y mode ones on average balances (F6). */
export function rowLabel(key: string, fallback: string, mode: Mode): string {
  const name = metricName(key) ?? fallback;
  if (!TTM_RATIOS.has(key)) return name;
  if (mode === 'Q') return `${name} (${t('TTM')})`;
  if (mode === 'Y') return `${name} (${t('avg')})`;
  return name;
}

/** What a row's name explains, its tooltip: the formula (`<key>.<mode>` first, then `<key>`), else what the line is; Q mode return ratios say TTM. */
export function rowTip(key: string, mode: Mode): string | undefined {
  if (mode === 'Q' && TTM_RATIOS.has(key)) return t('Net income of the last 4 quarters over the average of the opening and closing balance');
  return metricHint(key, mode);
}

/** a row of a section as the cards draw it: its definition, its cells, the unit source and the name and formula of the
 * mode; `color` marks a company's row in Compare mode */
export type ShownMetric = MetricDef & { /** the name before rowLabel gave it the words of the mode (a chart in its own period names itself again) */ name?: string; series: Point[]; source?: MetricSource; tip?: string; color?: string; /** Q mode: the TTM line of its chart (Processed.ttmSeries) */ ttm?: Point[]; /** its verdict (app/verdict.ts), none in Compare */ verdict?: VerdictResult; /** the rule that judged it, for the verdict's explanation */ rule?: Rule; /** the colour of its section where a grid mixes sections (the verdict panel) */ section?: string };

/** a row as a section card and the verdict panel draw it: its line, TTM line and source in `pd`, the name and formula of
 * the mode and its verdict (one builder for both, rules/reusable-components.md) */
export function shownRow(def: MetricDef, computed: boolean, pd: Processed, mode: Mode, verdictFor?: (key: string) => VerdictResult): ShownMetric {
  return {
    ...def,
    series: (computed ? pd.computedSeries[def.key] : pd.metricSeries[def.key]) ?? [],
    source: computed ? pd.computedSource[def.key] : pd.metricSource[def.key],
    ttm: pd.ttmSeries[def.key],
    name: def.label,
    // Q mode return ratios are on the trailing twelve months, Y mode ones on average balances (F6): the name says so
    label: rowLabel(def.key, def.label, mode),
    // the formula of the row (F15)
    tip: rowTip(def.key, mode),
    // good, so-so or weak, the same in every period (app/verdict.ts)
    ...(verdictFor ? { verdict: verdictFor(def.key), rule: ruleOf(def.key, pd.industry) } : {}),
  };
}

/** the shown rows of a section: its metrics, then its computed rows, those with values in this mode first split from the
 * rest by the card (app/section-data.ts splitByData) */
export const sectionRows = (section: SectionDef, pd: Processed, mode: Mode, verdictFor?: (key: string) => VerdictResult): ShownMetric[] =>
  [...section.metrics.map((m) => shownRow(m, false, pd, mode, verdictFor)), ...(section.computed || []).map((c) => shownRow(c, true, pd, mode, verdictFor))];

/** the verdicts of every chart with values on the page, section by section: the company's stars are the sum of the stars
 * of its sections (owner 2026-12-04: "for all sections in total") */
export const pageVerdicts = (pd: Processed, mode: Mode, verdictFor: (key: string) => VerdictResult): Verdict[] => {
  const seen = new Set<string>();
  return sectionsFor(pd.industry.kind).flatMap((section) =>
    sectionRows(section, pd, mode, verdictFor).filter((row) => {
      if (seen.has(row.key) || !hasValues(row.series)) return false;
      seen.add(row.key);
      return true;
    }).map((row) => row.verdict?.verdict ?? 'none'),
  );
};
