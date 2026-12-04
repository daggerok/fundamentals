/// <reference lib="esnext" />
// Export of a section card (UI review step 3), an icon with the word in its tooltip (owner 2026-12-04, ui/icons.tsx ExportIcon): the rows and period columns of the section's table as CSV
// (app/csv.ts), into the clipboard first (tab-separated, so Google Sheets pastes it as columns), as a file `<TICKER>-<section>-<Y|Q|I>.csv` second (the order of accounts
// Settings Export: "copy and paste and next we would have file"). The icon turns into ✓ with Copied as its tooltip for a
// moment, or red with Not copied when the browser refused. The same file whether the card shows charts or the table: it is the table's data
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { csvFileName, sectionCsv, sectionTsv, type CsvWords } from '../app/csv';
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import type { Processed } from '../app/process';
import { TTM_KEY } from '../app/quarters';
import { copyText, saveFile } from './download';
import { CheckIcon, ExportIcon } from './icons';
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
  const table = (as: typeof sectionCsv) => as(
    metrics.map((m) => ({ label: m.label, unit: m.unit, currency: m.source?.currency, series: m.series })),
    pd.periodKeys.map((key) => ({ key, label: key === TTM_KEY ? t('TTM') : pd.getLabel(key) })),
    csvWords(),
  );
  const pick = (k: string) => {
    if (k === 'file') { saveFile(csvFileName(ticker, sectionKey, mode), table(sectionCsv)); return; }
    void copyText(table(sectionTsv)).then((ok) => {
      setSaid(ok ? 'copied' : 'refused');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setSaid(null), 1500);
    });
  };
  const icon = said === 'copied' ? <span className="text-[var(--brand)]"><CheckIcon /></span> : said === 'refused' ? <span className="text-red-500"><ExportIcon /></span> : <ExportIcon />;
  const title = said === 'copied' ? t('Copied') : said === 'refused' ? t('Not copied') : `${t('Export')}: ${t('the table of this section into the clipboard for a spreadsheet, or as a CSV file')}`;
  return (
    <MenuButton name={`export-${sectionKey}`} icon={icon} disabled={!metrics.length} onPick={pick} title={title}
      items={[
        { key: 'clipboard', label: `📋 ${t('Copy to the clipboard')}`, hint: t('Tab-separated, one line per period: pastes into Google Sheets as columns') },
        { key: 'file', label: `📄 ${t('Save as a CSV file')}`, hint: csvFileName(ticker, sectionKey, mode) },
      ]} />
  );
}
