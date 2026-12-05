/// <reference lib="esnext" />
// One statement section as a card (UI review U34, U35): the title in the brand colour, the currency of its money rows
// after it in a table, ⤢ to open the table big (ui/Card.tsx, ui/Zoom.tsx); the body is the charts or the table of its
// rows and the line of the rows the company does not report. In the Charts view the card has no ⤢: each chart has its
// own (ui/MetricChart.tsx, owner 2026-12-03: "we must have it for each individual chart but not for the card"). A
// section without data keeps its head (and its ⤢ in the Table view) and says why (U12).
// memo: typing in the search, a log line or an open panel draws no section again; only its own inputs do. `lang` is one
// of them because the words come from t(). The Export icon in the head gives the section's table as CSV (ui/SectionExport.tsx),
// switched off on a card with nothing to export. The period switch lives in the navbar and in the big view of each chart
// (ui/PeriodPills.tsx), not in the card head
import * as React from 'react';
import { memo } from 'react';
import { t, type Lang } from '../app/i18n';
import type { Mode, View } from '../app/prefs';
import { hasValues, type Processed } from '../app/process';
import { emptyReason, splitByData } from '../app/section-data';
import type { SectionDef } from '../app/statements';
import { Card } from './Card';
import type { VerdictResult } from '../app/verdict';
import { sectionCount } from '../app/scorecard';
import { VerdictCount } from './VerdictMark';
import { ChartGrid, type ProcIn } from './ChartGrid';
import { sectionCurrency } from './format';
import { MetricTable } from './MetricTable';
import { rowLabel, rowTip, type ShownMetric } from './rows';
import { SectionExport } from './SectionExport';
import { emptyText, sectionTitle } from './words';

const MUTED = 'text-slate-500 dark:text-slate-400';

let draws = 0;
/** how many times a section card was drawn: the render test proves a keystroke in the search draws none (U35) */
export const sectionCardDraws = (): number => draws;

type Props = { section: SectionDef; pd: Processed; mode: Mode; view: View; interim: boolean; quarterly: boolean; procIn: ProcIn; verdictFor: (key: string) => VerdictResult; ticker: string; lang: Lang };

export const SectionCard = memo(function SectionCard({ section, pd, mode, view, interim, quarterly, procIn, verdictFor, ticker }: Props) {
  draws += 1;
  const { metricSeries, computedSeries, metricSource, computedSource } = pd;
  const { shown, missing } = splitByData<ShownMetric>(
    [
      ...section.metrics.map((m) => ({ ...m, series: metricSeries[m.key] ?? [], source: metricSource[m.key], ttm: pd.ttmSeries[m.key] })),
      ...(section.computed || []).map((c) => ({ ...c, series: computedSeries[c.key] ?? [], source: computedSource[c.key], ttm: pd.ttmSeries[c.key] })),
    ].map((m) => ({
      ...m,
      name: m.label,
      // Q mode return ratios are on the trailing twelve months, Y mode ones on average balances (F6): the name says so
      label: rowLabel(m.key, m.label, mode),
      // the formula of the row (F15)
      tip: rowTip(m.key, mode),
      // good, so-so or weak, the same in every period (app/verdict.ts)
      verdict: verdictFor(m.key),
    })),
    (m) => hasValues(m.series),
  );
  const title = sectionTitle(section.titleKey) ?? section.title;
  const exportTool = <SectionExport sectionKey={section.titleKey} metrics={shown} pd={pd} ticker={ticker} mode={mode} />;

  // a section without data keeps its head and, in the Table view, its ⤢ (controls always shown) and says why in one
  // line (U12)
  if (!shown.length) {
    const why = <p className={`text-sm ${MUTED}`} data-section-empty>{emptyText(emptyReason(mode, interim))}</p>;
    return <Card id={section.titleKey} title={title} tools={exportTool} expand={view === 'T' ? why : undefined}>{why}</Card>;
  }

  // the currency of the money rows of a table, said once in the head instead of in every row (U17); a chart says its
  // unit on its own axis ($400B)
  const headCurrency = view === 'T' ? sectionCurrency(shown.filter((m) => m.unit === '$M').map((m) => m.source?.currency)) : null;
  const unitLead = headCurrency && (
    <span className={`text-xs ${MUTED} whitespace-nowrap`} data-section-unit>
      {t('{cur}, millions').replace('{cur}', headCurrency)}
    </span>
  );
  // its weak charts (else so-so ones) counted after the title, so a glance down the page finds the problems
  const count = sectionCount(shown.map((m) => m.verdict?.verdict));
  const lead = count || unitLead ? <>{count && <VerdictCount count={count} />}{unitLead}</> : null;
  // the metrics of the section the company does not report, named once under it (U12)
  const body = (
    <>
      {view === 'C' ? (
        <ChartGrid metrics={shown} mode={mode} color={section.color} avail={{ interim, quarterly }} procIn={procIn} />
      ) : (
        <MetricTable
          metrics={shown}
          pd={pd}
          ticker={ticker}
          headCurrency={headCurrency}
          caption={[title, ticker, headCurrency ? t('{cur}, millions').replace('{cur}', headCurrency) : ''].filter(Boolean).join(', ')}
        />
      )}
      {missing.length > 0 && (
        <p className={`text-xs ${MUTED}`} data-missing-metrics>
          {t('No data')}: {missing.join(', ')}
        </p>
      )}
    </>
  );
  return (
    <Card id={section.titleKey} title={title} lead={lead || undefined} tools={exportTool} expand={view === 'T' ? body : undefined}>
      {body}
    </Card>
  );
});
