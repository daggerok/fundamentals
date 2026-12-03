/// <reference lib="esnext" />
// Charts or the table, one switch of ui/Toggle.tsx; the navbar and Settings draw this one component
// (rules/reusable-components.md)
import * as React from 'react';
import { t } from '../app/i18n';
import type { View } from '../app/prefs';
import { Toggle } from './Toggle';

export function ViewToggle({ view, setView }: { view: View; setView: (v: View) => void }) {
  return (
    <Toggle
      value={view}
      a={{ value: 'C', text: t('Charts'), title: t('Show charts') }}
      b={{ value: 'T', text: t('Table'), title: t('Show the table') }}
      label={t('Charts / table')}
      onChange={setView}
    />
  );
}
