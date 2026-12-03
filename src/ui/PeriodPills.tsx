/// <reference lib="esnext" />
// The period of the statements: Annual, Quarterly or Interim (6-K), one choice of ui/Pills.tsx. The navbar and Settings
// draw this one component (rules/reusable-components.md). Letters on a phone, words from sm up; the full name is always
// the title and the accessible name (UI review U25, U31). Interim is switched off with a tip for a company without 6-K
// reports (U12)
import * as React from 'react';
import { t } from '../app/i18n';
import type { Mode } from '../app/prefs';
import { Pills } from './Pills';

export const MODES: readonly Mode[] = ['Y', 'Q', 'I'];
export const modeName = (m: Mode): string => (m === 'Y' ? t('Annual') : m === 'Q' ? t('Quarterly') : t('Interim (6-K)'));

export function PeriodPills({ mode, setMode, interim, short = true }: { mode: Mode; setMode: (m: Mode) => void; interim: boolean; short?: boolean }) {
  return (
    <Pills
      items={MODES}
      value={mode}
      label={t('Annual / quarterly / interim reports')}
      labelOf={(m) => (short ? <><span className="sm:hidden">{m}</span><span className="max-sm:hidden">{modeName(m)}</span></> : modeName(m))}
      nameOf={modeName}
      offOf={(m) => (m === 'I' && !interim ? t('No interim (6-K) reports for this company') : null)}
      onChange={setMode}
    />
  );
}
