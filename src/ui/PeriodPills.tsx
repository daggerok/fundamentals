/// <reference lib="esnext" />
// The period, one switch (owner 2026-12-04: "One group: Annual | Quarters | TTM", "single option switcher for all these
// ... having disabled some if not applicable"): Annual, Quarters and TTM in one choice of ui/Pills.tsx (a foreign
// company's recent 6-K reports are its Quarters, owner 2026-12-04).
// The navbar draws it for the page, the big view of a chart for that chart alone (ui/ChartGrid.tsx); an option that
// does not apply stays in view, switched off, and its tip says why (app/period.ts periodOff). Letters on a phone
// (Y Q TTM), words from sm up; the full name is always the title and the accessible name (UI review U25, U31)
import * as React from 'react';
import { t } from '../app/i18n';
import { PERIODS, type Period, type PeriodOff } from '../app/period';
import { Pills } from './Pills';

/** the word of an option: the pill from sm up and the mark of a chart's own choice (ui/OwnChoiceMark.tsx) */
export const periodWord = (p: Period): string => (p === 'Y' ? t('Annual') : p === 'Q' ? t('Quarters') : t('TTM'));
const LETTER: Record<Period, string> = { Y: 'Y', Q: 'Q', TTM: 'TTM' };
/** the letters of a phone: Y, Q, TTM (the host of the embed draws them too) */
export const periodLetter = (p: Period): string => LETTER[p];

/** the full name of an option: its title and accessible name */
export function periodName(p: Period): string {
  if (p === 'Y') return t('Annual: each fiscal year (10-K)');
  if (p === 'Q') return t('Quarters: each quarter on its own (10-Q; for a foreign company its 6-K reports)');
  return t('TTM: the last 4 quarters at each quarter');
}

/** why an option is switched off, in words */
export function periodOffText(off: PeriodOff): string {
  switch (off) {
    case 'no-quarterly': return t('No quarterly (10-Q) reports and no recent 6-K data in SEC for this company');
    case 'interim-ttm': return t('6-K reports are half-years and other ranges: they do not add up to twelve months');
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
