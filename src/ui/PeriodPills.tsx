/// <reference lib="esnext" />
// The period, one switch (owner 2026-12-04: "One group: Annual | Quarters | TTM", "single option switcher for all these
// ... having disabled some if not applicable"): Annual, Quarters, TTM and Interim (6-K) in one choice of ui/Pills.tsx.
// The navbar draws it for the page, the big view of a chart for that chart alone (ui/ChartGrid.tsx); an option that
// does not apply stays in view, switched off, and its tip says why (app/period.ts periodOff). Letters on a phone
// (Y Q TTM I), words from sm up; the full name is always the title and the accessible name (UI review U25, U31)
import * as React from 'react';
import { t } from '../app/i18n';
import { PERIODS, type Period, type PeriodOff } from '../app/period';
import { Pills } from './Pills';

/** the word of an option: the pill from sm up and the mark of a chart's own choice (ui/OwnChoiceMark.tsx) */
export const periodWord = (p: Period): string => (p === 'Y' ? t('Annual') : p === 'Q' ? t('Quarters') : p === 'TTM' ? t('TTM') : t('Interim'));
const LETTER: Record<Period, string> = { Y: 'Y', Q: 'Q', TTM: 'TTM', I: 'I' };

/** the full name of an option: its title and accessible name */
export function periodName(p: Period): string {
  if (p === 'Y') return t('Annual: each fiscal year (10-K)');
  if (p === 'Q') return t('Quarters: each quarter on its own (10-Q)');
  if (p === 'TTM') return t('TTM: the last 4 quarters at each quarter');
  return t('Interim (6-K): the half-year and quarterly reports of a foreign company');
}

/** why an option is switched off, in words */
export function periodOffText(off: PeriodOff): string {
  switch (off) {
    case 'no-interim': return t('No interim (6-K) reports for this company');
    case 'no-quarterly': return t('No quarterly (10-Q) reports for this company');
    case 'table-ttm': return t('Only for the charts: the table has its own TTM column');
    case 'compare-ttm': return t('Only for the charts of one company');
    case 'balance-ttm': return t('A balance is a point in time: its TTM is the quarter itself');
    case 'no-data': return t('No data for this chart in this period');
  }
}

export function PeriodPills({ value, onChange, offOf, scope }: {
  value: Period;
  onChange: (p: Period) => void;
  offOf: (p: Period) => PeriodOff | null;
  /** page (the navbar) or chart (the big view of one chart) */
  scope: 'page' | 'chart';
}) {
  return (
    <span className={`inline-flex ${scope === 'page' ? 'max-sm:w-full' : ''}`} data-period-choice={value} data-period-scope={scope}>
      <Pills
        items={PERIODS}
        value={value}
        label={t('Period')}
        labelOf={(p) => <><span className="sm:hidden">{LETTER[p]}</span><span className="max-sm:hidden">{periodWord(p)}</span></>}
        nameOf={periodName}
        offOf={(p) => { const off = offOf(p); return off ? periodOffText(off) : null; }}
        onChange={onChange}
        grow={scope === 'page'}
      />
    </span>
  );
}
