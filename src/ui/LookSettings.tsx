/// <reference lib="esnext" />
// The navbar's switches once more in ⚙️ Settings, and the text size (UI review U27): one SettingRow each
// copied from accounts src/viewer/ui/LookSettings.tsx (ThemeLanguageSetting), pattern settings sections; the text size
// is fundamentals' own (accounts has none)
import * as React from 'react';
import { t } from '../app/i18n';
import { chartColourBy, DEFAULT_SCALE, setColourBy, setTextScale, stepScale, textScale } from '../app/prefs';
import { COLOUR_BY } from '../app/verdict-look';
import type { ThemeMode } from '../shared/theme';
import { LangButton, ThemeButton } from './IconButtons';
import { Pills } from './Pills';
import { SettingRow } from './SettingRow';
import { useStore } from './useStore';

/**
 * The theme and the language on one line: the theme button says its mode by its icon (the system mode carries an "A"),
 * so it has no words beside it; `theme` comes from App's useTheme, the one owner of the theme
 */
export function ThemeLanguageSetting({ theme }: { theme: { mode: ThemeMode; systemDark: boolean; cycle: () => void } }) {
  return <SettingRow control={<><ThemeButton theme={theme} /><LangButton /></>}>{t('The language of the app')}</SettingRow>;
}

/**
 * The text size of the tables and charts in steps, 100% by default, in one place instead of a slider in every section
 * head (U27). A step only sets `--scale` on <html> (app/prefs.ts setTextScale): the sizes are CSS, so no card is drawn
 * again
 */
export function TextSizeSetting() {
  const scale = useStore(textScale);
  const btn = 'tb !h-[26px] !w-auto px-2 text-xs font-semibold';
  return (
    <SettingRow control={
      <div role="group" aria-label={t('Text size')} className="flex flex-none items-center gap-1" data-text-size={scale}>
        <button type="button" className={btn} onClick={() => setTextScale(stepScale(scale, -1))} disabled={stepScale(scale, -1) === scale}
          title={t('Smaller text')} aria-label={t('Smaller text')}>A-</button>
        <span className="num w-11 text-center text-xs font-medium" aria-live="polite">{Math.round(scale * 100)}%</span>
        <button type="button" className={btn} onClick={() => setTextScale(stepScale(scale, 1))} disabled={stepScale(scale, 1) === scale}
          title={t('Larger text')} aria-label={t('Larger text')}>A+</button>
        <button type="button" className={btn} onClick={() => setTextScale(DEFAULT_SCALE)} disabled={scale === DEFAULT_SCALE}
          title={t('Text size back to 100%')} aria-label={t('Text size back to 100%')}>↺</button>
      </div>
    }>{t('Text size of the tables and charts')}</SettingRow>
  );
}

/**
 * What colours the charts (owner 2026-12-04, Fable UI/UX): their verdict, the default (good in the palette's colour,
 * so-so amber, weak red, no verdict grey), or their section as before; the glyphs stay either way (app/verdict-look.ts)
 */
export function ColourBySetting() {
  const by = useStore(chartColourBy);
  return (
    <SettingRow control={
      <span data-colour-by={by}>
        <Pills items={COLOUR_BY} value={by} label={t('Chart colour')} onChange={(v) => setColourBy(v)}
          labelOf={(v) => (v === 'verdict' ? t('By verdict') : t('By section'))}
          nameOf={(v) => (v === 'verdict' ? t('By verdict: good, so-so or weak') : t('By section: the colour of its section'))} />
      </span>
    }>{t('Chart colour')}</SettingRow>
  );
}
