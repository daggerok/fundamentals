/// <reference lib="esnext" />
// ⬇ Export of a section card (UI review step 3): the rows and period columns of the section's table as CSV
// (app/csv.ts), into the clipboard first, as a file `<TICKER>-<section>-<Y|Q|I>.csv` second (the order of accounts
// Settings Export: "copy and paste and next we would have file"). The button says ✓ Copied for a moment, or that the
// browser refused. The same file whether the card shows charts or the table: it is the table's data
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { csvFileName, sectionCsv, type CsvWords } from '../app/csv';
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import type { Processed } from '../app/process';
import { TTM_KEY } from '../app/quarters';
import { copyText, saveFile } from './download';
import { MenuButton } from './MenuButton';
import type { ShownMetric } from './rows';
import { derivedText, notMeaningfulText } from './words';

/** the words of the file, in the language of the screen */
const csvWords = (): CsvWords => ({
  period: t('Period'),
  periodEnd: t('Period end'),
  notes: t('Notes'),
  unitOf: (unit, cur) => {
    switch (unit) {
      case '$M': return t('{cur}, millions', { cur });
      case '$': return t('{cur} per share', { cur });
      case '%': return '%';
      case 'x': return 'x';
      case '#M': return t('millions');
      case 'd': return t('days');
      default: return '';
    }
  },
  nm: t('n/m'),
  nmWhy: notMeaningfulText,
  derivedHow: derivedText,
});

export function SectionExport({ sectionKey, metrics, pd, ticker, mode }: { sectionKey: string; metrics: ShownMetric[]; pd: Processed; ticker: string; mode: Mode }) {
  const [said, setSaid] = useState<'copied' | 'refused' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const csv = () => sectionCsv(
    metrics.map((m) => ({ label: m.label, unit: m.unit, currency: m.source?.currency, series: m.series })),
    pd.periodKeys.map((key) => ({ key, label: key === TTM_KEY ? t('TTM') : pd.getLabel(key) })),
    csvWords(),
  );
  const pick = (k: string) => {
    if (k === 'file') { saveFile(csvFileName(ticker, sectionKey, mode), csv()); return; }
    void copyText(csv()).then((ok) => {
      setSaid(ok ? 'copied' : 'refused');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setSaid(null), 1500);
    });
  };
  const label = said === 'copied' ? `✓ ${t('Copied')}` : said === 'refused' ? t('Not copied') : `⬇ ${t('Export')}`;
  return (
    <MenuButton name={`export-${sectionKey}`} label={label} disabled={!metrics.length} onPick={pick}
      title={t('The table of this section as CSV, in the clipboard or as a file')}
      items={[
        { key: 'clipboard', label: `📋 ${t('Copy CSV to the clipboard')}`, hint: t('One line per period, to paste into a spreadsheet') },
        { key: 'file', label: `📄 ${t('Save as a CSV file')}`, hint: csvFileName(ticker, sectionKey, mode) },
      ]} />
  );
}
