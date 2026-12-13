/// <reference lib="esnext" />
// Compare mode (UI review U24): up to four companies side by side in place of the dashboard. The first card holds the
// companies (each in its colour, with ✕ to take it out, a spinner while it loads, the reason when it cannot), the field
// that adds one (ui/TickerSearch.tsx: the published cache in CACHE mode, the SEC list in LIVE mode), the statement
// section, Values or Indexed (the first shared period = 100) and ✕ to leave. The second card is the section: per
// metric an overlaid chart (ui/CompareChart.tsx) or a table with one row per company (ui/MetricTable.tsx), as the
// navbar's Charts or Table says, over the periods every company has (app/compare.ts). The rules are app/compare.ts
import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { alignSeries, chartPeriods, commonCurrency, compareColor, indexSeries, MAX_COMPARE, sharedPeriods } from '../app/compare';
import { manifestTickers, type CompareFailure } from '../app/compare-load';
import { t } from '../app/i18n';
import type { DataSource, Mode, View } from '../app/prefs';
import { hasValues, type Point } from '../app/process';
import { TTM_KEY } from '../app/quarters';
import { loadStaticManifest } from '../app/sec-client';
import { sectionsFor } from '../app/statements';
import type { TickerList } from '../app/suggest';
import { Card } from './Card';
import { ColumnHelp, metricAsk } from './ColumnHelp';
import { CompareChart } from './CompareChart';
import { CORNER_BUTTON, CloseIcon, CompareIcon } from './icons';
import { MetricTable } from './MetricTable';
import { Pills } from './Pills';
import { rowLabel, rowTip, type ShownMetric } from './rows';
import { TickerSearch } from './TickerSearch';
import { Toggle } from './Toggle';
import type { CompareEntry } from './useCompareData';
import { CHART_GRID, useGridColumn } from './useGridColumn';
import { sectionTitle } from './words';

const MUTED = 'text-slate-500 dark:text-slate-400';
const SECTIONS = sectionsFor(null).map((s) => s.titleKey);
const shortName = (key: string): string =>
  key === 'section.income' ? t('Income') : key === 'section.cash' ? t('Cash flow') : key === 'section.balance' ? t('Balance') : key === 'section.dividends' ? t('Dividends') : t('Per share');

/** why a company of the comparison has no data */
function failText(sym: string, kind: CompareFailure | 'draw'): string {
  switch (kind) {
    case 'not-cached': return t('{sym} is not in the published cache', { sym });
    case 'unknown-ticker': return t('{sym}: no such ticker', { sym });
    case 'proxy-down': return t('{sym}: the SEC proxy did not answer', { sym });
    case 'empty': return t('{sym}: SEC has no usable data', { sym });
    default: return t('{sym} could not be processed', { sym });
  }
}

type Row = { sym: string; color: string; points: Point[]; currency: string | null; noIndex: boolean };
type MetricRows = { key: string; label: string; unit: string; tip?: string; rows: Row[] };

export function CompareView({ list, entries, mode, view, dataSource, tickers, onAdd, onRemove, onClose }: {
  list: readonly string[];
  entries: readonly CompareEntry[];
  mode: Mode;
  view: View;
  dataSource: DataSource;
  /** the SEC ticker list of the App (the Add field in LIVE mode) */
  tickers: TickerList | null;
  onAdd: (sym: string) => void;
  onRemove: (sym: string) => void;
  onClose: () => void;
}) {
  const [section, setSection] = useState<string>(SECTIONS[0]!);
  const [indexed, setIndexed] = useState(false);
  // the Add field offers the published cache in CACHE mode (a company outside it cannot be compared on Pages)
  const [cached, setCached] = useState<TickerList | null>(null);
  useEffect(() => {
    if (dataSource !== 'cache' || cached) return;
    let live = true;
    void loadStaticManifest().then((m) => { if (live && m) setCached(manifestTickers(m.files, m.names)); });
    return () => { live = false; };
  }, [dataSource, cached]);
  const pickList = dataSource === 'cache' ? cached ?? tickers : tickers;

  const ok = entries.filter((e): e is Extract<CompareEntry, { state: 'ok' }> => e.state === 'ok');
  const colorOf = (sym: string) => compareColor(list.indexOf(sym));
  // the periods every loaded company has, by label, oldest first
  // (Indexed leaves out the TTM column: a four-quarter sum over one quarter is no growth)
  const labels = useMemo(() => {
    const shared = sharedPeriods(ok.map((e) => e.pd.periodKeys.map((k) => e.pd.getLabel(k))));
    return indexed ? shared.filter((l) => l !== TTM_KEY) : shared;
  }, [ok, indexed]);
  const def = sectionsFor(null).find((s) => s.titleKey === section) ?? sectionsFor(null)[0]!;
  const metrics: MetricRows[] = useMemo(() => {
    const defs = [...def.metrics.map((m) => ({ ...m, computed: false })), ...(def.computed ?? []).map((m) => ({ ...m, computed: true }))];
    return defs.map((m) => {
      const rows = ok.map((e): Row => {
        const series = (m.computed ? e.pd.computedSeries : e.pd.metricSeries)[m.key] ?? [];
        const aligned = alignSeries(series, labels);
        const idx = indexed ? indexSeries(aligned) : null;
        const currency = (m.computed ? e.pd.computedSource : e.pd.metricSource)[m.key]?.currency ?? null;
        return { sym: e.sym, color: colorOf(e.sym), points: indexed ? idx ?? aligned.map((p) => ({ label: p.label, periodKey: p.periodKey, value: null })) : aligned, currency, noIndex: indexed && !idx };
      });
      return { key: m.key, label: rowLabel(m.key, m.label, mode), unit: indexed ? 'idx' : m.unit, tip: rowTip(m.key, mode), rows };
    }).filter((m) => m.rows.some((r) => hasValues(r.points)) || (indexed && m.rows.some((r) => r.noIndex)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def, ok, labels, indexed, mode, list]);

  const loading = entries.some((e) => e.state === 'loading');
  const full = list.length >= MAX_COMPARE;
  const title = sectionTitle(def.titleKey) ?? def.title;
  const noIndexLine = (m: MetricRows) => {
    const without = m.rows.filter((r) => r.noIndex).map((r) => r.sym);
    return without.length ? <p className={`text-xs ${MUTED}`} data-no-index>{t('No index for {list}: the first shared value is missing, zero or negative', { list: without.join(', ') })}</p> : null;
  };

  return (
    <div className="flex flex-col gap-4 lg:gap-6" data-compare>
      <section className="card flex flex-col gap-3" aria-labelledby="compare-title" data-compare-bar>
        {/* one line (owner 2026-12-04: "Compare ticker and input - all could be located on the same line"): the title, the
            companies, the field that adds one, the section and Values or Indexed, ✕ at the far end; it wraps only when
            the screen is too narrow. A phone keeps ✕ on the title's line and the rest below (pattern phone-head-corner-first) */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2 id="compare-title" className="text-lg font-semibold" style={{ color: 'var(--brand)' }}><span className="inline-flex items-center gap-2"><CompareIcon />{t('Compare')}</span></h2>
          <span className={`text-xs ${MUTED}`}>{t('{n} of {max} companies', { n: list.length, max: MAX_COMPARE })}</span>
          <button type="button" className={`${CORNER_BUTTON} max-sm:!ml-auto sm:order-last`} title={t('Close compare')} aria-label={t('Close compare')} onClick={onClose} data-compare-close><CloseIcon /></button>
          {/* the companies: each in its colour, ✕ takes it out */}
          <ul className="m-0 flex min-w-0 list-none flex-wrap gap-1.5 p-0 max-sm:order-1 max-sm:w-full" aria-label={t('Companies compared')} data-compare-list>
            {entries.map((e) => (
              <li key={e.sym} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 py-0.5 pl-2 pr-1 text-xs dark:border-slate-700 dark:bg-slate-800" data-compare-company={e.sym} data-state={e.state}>
                <span aria-hidden className="inline-block size-2.5 flex-none rounded-full" style={{ background: colorOf(e.sym) }} />
                <span className="font-mono font-bold">{e.sym}</span>
                {e.state === 'ok' && <span className={`min-w-0 max-w-56 truncate ${MUTED}`} title={e.company.title}>{e.company.title}</span>}
                {e.state === 'loading' && <span className={MUTED} role="status">{t('Loading {sym}…', { sym: e.sym })}</span>}
                {e.state === 'error' && <span className="text-rose-700 dark:text-rose-300" data-compare-error={e.error}>{failText(e.sym, e.error)}</span>}
                <button type="button" className="hit [--hit-y:10px] [--hit-x:6px] grid size-5 flex-none place-items-center rounded text-slate-500 outline-none transition-colors hover:bg-slate-200 hover:text-slate-900 keys-focus:text-[var(--brand)] dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white" title={t('Remove {sym}', { sym: e.sym })} aria-label={t('Remove {sym}', { sym: e.sym })} onClick={() => onRemove(e.sym)} data-compare-remove={e.sym}><CloseIcon size="size-3.5" /></button>
              </li>
            ))}
          </ul>
          {full ? (
            <span className={`text-xs ${MUTED} max-sm:order-1`} data-compare-full>{t('Four companies at most: take one out to add another')}</span>
          ) : (
            <TickerSearch ticker="" tickers={pickList} loading={false} onSearch={(sym) => sym.trim() && onAdd(sym)} idPrefix="compare" focusOnMount={false} action={t('Add')} fieldLabel={t('Company to add')} clearAfter className="max-sm:order-1 sm:max-w-xs sm:basis-56" />
          )}
          <span className="ml-auto flex flex-wrap items-center justify-end gap-3 max-sm:order-1">
            <Pills items={SECTIONS} value={def.titleKey} label={t('Statement section')} labelOf={shortName} nameOf={(k) => sectionTitle(k) ?? k} onChange={setSection} />
            <Toggle value={indexed ? 'I' : 'V'} label={t('Values / indexed growth')} onChange={(v) => setIndexed(v === 'I')}
              a={{ value: 'V', text: t('Values'), title: t('Show the values') }}
              b={{ value: 'I', text: t('Indexed'), title: t('Show growth from the first shared period, which is 100') }} />
          </span>
        </div>
        <p className={`text-xs ${MUTED}`}>{t('Each company with its own fiscal years and quarters; only the periods all of them have are shown')}</p>
      </section>

      {/* ⤢ of the card only in Table view; in Charts view each chart has its own ⤢ (ui/CompareChart.tsx, owner 2026-12-03:
          "we must have it for each individual chart but not for the card") */}
      <Card id="compare.section" title={title} lead={labels.length ? <span className={`text-xs ${MUTED}`} data-compare-periods>{t('{from} to {to}', { from: labels[0]!, to: labels[labels.length - 1]! })}</span> : undefined}
        expand={view === 'T' ? <CompareBody metrics={metrics} labels={labels} mode={mode} view={view} noIndexLine={noIndexLine} indexed={indexed} /> : undefined}>
        {!ok.length ? (
          <p className={`text-sm ${MUTED}`} data-compare-empty>{loading ? t('Loading the companies…') : t('Add a company to compare')}</p>
        ) : !labels.length ? (
          <p className={`text-sm ${MUTED}`} data-compare-empty>{t('These companies share no period in this mode')}</p>
        ) : (
          <CompareBody metrics={metrics} labels={labels} mode={mode} view={view} noIndexLine={noIndexLine} indexed={indexed} />
        )}
      </Card>
    </div>
  );
}

/** the metrics of the section: charts in a grid or one small table each */
function CompareBody({ metrics, labels, mode, view, noIndexLine, indexed }: { metrics: MetricRows[]; labels: string[]; mode: Mode; view: View; noIndexLine: (m: MetricRows) => React.ReactNode; indexed: boolean }) {
  const { ref, chartWidth } = useGridColumn();
  const charted = chartPeriods(labels, mode);
  if (!metrics.length) return <p className={`text-sm ${MUTED}`}>{t('The companies report none of these metrics in this mode.')}</p>;
  if (view === 'C') {
    return (
      <div ref={ref} className={CHART_GRID} data-compare-charts>
        {metrics.map((m) => (
          <div key={m.key} className="flex flex-col gap-1">
            <CompareChart name={indexed ? `${m.label} (${t('index')})` : m.label} metricKey={m.key} unit={m.unit} tip={m.tip} labels={charted} width={chartWidth}
              lines={m.rows.map((r) => ({ sym: r.sym, color: r.color, currency: r.currency, values: charted.map((l) => r.points[labels.indexOf(l)]?.value ?? null) }))} />
            {noIndexLine(m)}
          </div>
        ))}
      </div>
    );
  }
  const columns = { periodKeys: labels, getLabel: (k: string) => k };
  return (
    <div className="flex flex-col gap-5" data-compare-tables>
      {metrics.map((m) => {
        const currency = commonCurrency(m.rows.map((r) => r.currency));
        const head = m.unit === '$M' ? currency : null;
        const rows: ShownMetric[] = m.rows.map((r) => ({ key: r.sym, label: r.sym, unit: m.unit, series: r.points, source: { secUnit: null, currency: r.currency }, color: r.color }));
        const unitText = m.unit === '$M' && head ? t('{cur}, millions', { cur: head }) : m.unit === 'idx' ? t('index, first shared period = 100') : '';
        return (
          <div key={m.key} className="flex flex-col gap-1.5" data-compare-metric={m.key}>
            <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold">
              <ColumnHelp hint={m.tip} ask={metricAsk(m.key, m.label)} name={m.label}>{(d) => <span aria-describedby={d}>{m.label}</span>}</ColumnHelp>{unitText && <span className={`text-xs font-normal ${MUTED}`}>{unitText}</span>}
            </h3>
            <MetricTable metrics={rows} pd={columns} ticker={`compare-${m.key}`} headCurrency={head} corner={t('Company')}
              caption={[m.label, unitText].filter(Boolean).join(', ')} />
            {noIndexLine(m)}
          </div>
        );
      })}
    </div>
  );
}
