/// <reference lib="esnext" />
// Reset in the head of the Settings panel: Reset view puts the choices, theme, palette and language back to their
// defaults; with Full ticked it also forgets the proxy URLs and the cached company (every key of the app and its
// IndexedDB database, never another app's)
// copied from accounts src/viewer/ui/SettingsPanel.tsx (SettingsResets), pattern slide-down-panels
import * as React from 'react';
import { useState } from 'react';
import { t } from '../app/i18n';
import { resetView } from '../app/prefs';
import { fullReset } from '../app/reset';

export function SettingsResets() {
  const [full, setFull] = useState(false);
  return (
    <div role="group" aria-label={t('Reset')} data-resets data-reset-kind={full ? 'full' : 'view'}
      className={`flex min-h-[1.875rem] items-stretch overflow-hidden rounded-lg border text-xs font-medium transition-colors ${full ? 'border-rose-400 dark:border-rose-500/70' : 'border-amber-400 dark:border-amber-500/70'}`}>
      <button type="button" data-reset={full ? 'full' : 'view'} onClick={() => (full ? void fullReset() : resetView())}
        className={`pl-2.5 pr-1.5 transition-colors ${full ? 'text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-400/10' : 'text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-400/10'}`}
        title={full ? t('Everything this app keeps in this browser: the choices, the proxy URLs and the cached company') : t('Ticker, period, view, text size, data source, theme, palette and language back to their defaults; the proxy URLs and the cached company stay')}>{t('Reset')}</button>
      <label className="flex cursor-pointer items-center gap-1.5 pl-1.5 pr-2.5 text-rose-700 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-400/10"
        title={t('Ticked: Reset also forgets the proxy URLs and the cached company')}>
        {/* the box is red as the word: the real checkbox is kept for the keyboard and the reader, the drawn box follows it */}
        <input type="checkbox" className="peer sr-only" checked={full} onChange={(e) => setFull(e.target.checked)} data-full-reset-switch />
        <span aria-hidden="true" className="grid h-3.5 w-3.5 place-items-center rounded-[3px] border border-rose-500 text-[10px] leading-none text-transparent peer-checked:bg-rose-600 peer-checked:text-white peer-keys-focus:outline peer-keys-focus:outline-2 peer-keys-focus:outline-offset-1 peer-keys-focus:outline-rose-400 dark:border-rose-400 dark:peer-checked:bg-rose-500">✓</span>
        {t('Full')}
      </label>
    </div>
  );
}
