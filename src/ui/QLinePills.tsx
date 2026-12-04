/// <reference lib="esnext" />
// Quarters | TTM: what the Q mode charts draw (owner 2026-12-03: "we have this jumpings I dont like"): TTM, the default,
// the trailing twelve months at each quarter as a smooth line; Quarters each quarter on its own. The navbar holds the
// page's choice (NavQLinePills); the big view of a chart draws the same pills for that chart's own line, and a change in
// the navbar puts every chart back on it (app/overrides.ts, app/prefs.ts qLines). A pill group with one Tab stop, the
// arrows move the choice (ui/Pills.tsx)
import * as React from 'react';
import { t } from '../app/i18n';
import { qLines, setQLineGlobal, type Mode, type View } from '../app/prefs';
import { Q_LINES, type QLine } from '../app/quarters';
import { Pills } from './Pills';
import { useStore } from './useStore';

export const qLineWord = (v: QLine): string => (v === 'Q' ? t('Quarters') : t('TTM'));

/** the pills themselves; `off` says why they cannot be used now (the navbar outside the quarterly charts) */
export function QLinePills({ value, onChange, off = null, data }: { value: QLine; onChange: (v: QLine) => void; off?: string | null; data?: string }) {
  return (
    <span className="inline-flex" data-qline={value} data-qline-scope={data}>
      <Pills items={Q_LINES} value={value} label={t('Quarterly charts')} onChange={onChange} labelOf={qLineWord} offOf={() => off}
        nameOf={(v) => (v === 'Q' ? t('Quarters: each quarter on its own') : t('TTM: the last 4 quarters at each quarter'))} />
    </span>
  );
}

/** the navbar's Quarters | TTM: always shown, switched off with a tip outside the quarterly charts */
export function NavQLinePills({ mode, view }: { mode: Mode; view: View }) {
  const { global } = useStore(qLines);
  const off = mode !== 'Q' ? t('Only for the Quarterly period') : view !== 'C' ? t('Only for the charts') : null;
  return <QLinePills value={global} onChange={(v) => setQLineGlobal(v)} off={off} data="page" />;
}
