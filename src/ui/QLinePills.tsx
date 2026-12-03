/// <reference lib="esnext" />
// Quarters | TTM: what the Q mode charts draw (owner 2026-12-03: "we have this jumpings I dont like"): TTM, the default,
// the trailing twelve months at each quarter as a smooth line; Quarters each quarter on its own. One choice for the page
// (app/prefs.ts qLine, saved), shown in the head of every Charts card and in a chart's big view; a pill group with one
// Tab stop, the arrows move the choice (ui/Pills.tsx)
import * as React from 'react';
import { t } from '../app/i18n';
import { qLine, setQLine } from '../app/prefs';
import { Q_LINES } from '../app/quarters';
import { Pills } from './Pills';
import { useStore } from './useStore';

export function QLinePills() {
  const value = useStore(qLine);
  return (
    <span className="inline-flex" data-qline={value}>
      <Pills items={Q_LINES} value={value} label={t('Quarterly charts')} onChange={(v) => setQLine(v)}
        labelOf={(v) => (v === 'Q' ? t('Quarters') : t('TTM'))}
        nameOf={(v) => (v === 'Q' ? t('Quarters: each quarter on its own') : t('TTM: the last 4 quarters at each quarter'))} />
    </span>
  );
}
