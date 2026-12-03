/// <reference lib="esnext" />
// The color palette of the app, chosen in ⚙️ Settings (pattern color-palettes, UI review U30): a swatch and a name per
// palette, only the chosen one has a border; a click recolours the page at once and is remembered. The palettes of the
// owner's other apps: green (this app, accounts, twitter, youtube), indigo (gex, options-desk), blue (investments, ETFs,
// Stocks, fidelity-reports). Its words are translated by the `translate` prop until the i18n PR of P4
// copied from accounts src/viewer/ui/PalettePicker.tsx, pattern color-palettes
import * as React from 'react';
import { useLayoutEffect, useState } from 'react';
import { PALETTES, readPalette, savePalette, type Palette } from '../shared/theme';

const storage = (): Storage | undefined => {
  try { return globalThis.localStorage; } catch { return undefined; }
};
// the swatch is the palette's own accent in the light theme, so it reads the same on either page
const SWATCH: Record<Palette, string> = { green: '#368727', indigo: '#4f46e5', blue: '#2563eb' };
const NAME: Record<Palette, string> = { green: 'Emerald Ledger', indigo: 'Indigo Desk', blue: 'Ocean blue' };
// the hints describe the colour itself: a stranger does not know the owner's other apps
const HINT: Record<Palette, string> = { green: 'Green accents, the default', indigo: 'Deep indigo accents', blue: 'Bright blue accents' };

export function PalettePicker({ translate }: { translate: (text: string) => string }) {
  const [palette, setPalette] = useState<Palette>(() => readPalette(storage()));
  useLayoutEffect(() => { document.documentElement.dataset.palette = palette; }, [palette]);
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={translate('Color palette')} data-palette-picker>
      {PALETTES.map((p) => (
        <button key={p} type="button" role="radio" aria-checked={p === palette} title={translate(HINT[p])}
          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${p === palette ? 'border-[var(--brand-ring)] bg-[var(--brand-soft)] text-[var(--brand-ink)]' : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800'}`}
          onClick={() => { setPalette(p); savePalette(storage(), p); }} data-palette-choice={p}>
          <span className="size-3.5 rounded-full ring-2 ring-white dark:ring-slate-900" style={{ background: SWATCH[p] }} />
          {translate(NAME[p])}
        </button>
      ))}
    </div>
  );
}
