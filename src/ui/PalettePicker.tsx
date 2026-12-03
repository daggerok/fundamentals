/// <reference lib="esnext" />
// The color palette of the app, chosen in ⚙️ Settings (pattern color-palettes, UI review U30): a swatch and a name per
// palette, only the chosen one has a border; a click recolours the page at once and is remembered. The palettes of the
// owner's other apps: green (this app, accounts, twitter, youtube), indigo (gex, options-desk), blue (investments, ETFs,
// Stocks, fidelity-reports)
// copied from accounts src/viewer/ui/PalettePicker.tsx, pattern color-palettes; plus the keys of a radio group: one Tab
// stop, the arrows move the choice (app/radio-keys.ts, ui/radioKeys.ts)
import * as React from 'react';
import { useLayoutEffect, useState } from 'react';
import { t } from '../app/i18n';
import { tabStop } from '../app/radio-keys';
import { PALETTES, readPalette, savePalette, type Palette } from '../shared/theme';
import { onRadioKey } from './radioKeys';

const storage = (): Storage | undefined => {
  try { return globalThis.localStorage; } catch { return undefined; }
};
// the swatch is the palette's own accent in the light theme, so it reads the same on either page
const SWATCH: Record<Palette, string> = { green: '#368727', indigo: '#4f46e5', blue: '#2563eb' };

export function PalettePicker() {
  const [palette, setPalette] = useState<Palette>(() => readPalette(storage()));
  useLayoutEffect(() => { document.documentElement.dataset.palette = palette; }, [palette]);
  const name: Record<Palette, string> = { green: t('Emerald Ledger'), indigo: t('Indigo Desk'), blue: t('Ocean blue') };
  // the hints describe the colour itself: a stranger does not know the owner's other apps
  const hint: Record<Palette, string> = { green: t('Green accents, the default'), indigo: t('Deep indigo accents'), blue: t('Bright blue accents') };
  const stop = tabStop(PALETTES.length, PALETTES.indexOf(palette));
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Color palette')} onKeyDown={onRadioKey} data-palette-picker>
      {PALETTES.map((p, i) => (
        <button key={p} type="button" role="radio" aria-checked={p === palette} title={hint[p]} tabIndex={i === stop ? 0 : -1}
          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${p === palette ? 'border-[var(--brand-ring)] bg-[var(--brand-soft)] text-[var(--brand-ink)]' : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'}`}
          onClick={() => { setPalette(p); savePalette(storage(), p); }} data-palette-choice={p}>
          <span className="size-3.5 rounded-full ring-2 ring-white dark:ring-slate-900" style={{ background: SWATCH[p] }} />
          {name[p]}
        </button>
      ))}
    </div>
  );
}
