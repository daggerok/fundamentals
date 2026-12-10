/// <reference lib="esnext" />
// The text size of the tables and charts in steps: A-, a slider, A+, the % and a way back (owner 2026-12-10: in Settings only, not on
// the navbar; the same component in accounts' Settings). A step only sets
// `--scale` on <html> (app/prefs.ts setTextScale): the sizes are CSS, so no card is drawn again
import * as React from 'react';
import { t } from '../app/i18n';
import { DEFAULT_SCALE, SCALE_STEPS, setTextScale, snapScale, stepScale, textScale } from '../app/prefs';
import { useStore } from './useStore';

export function TextSizeStepper({ className = '' }: { className?: string }) {
  const scale = useStore(textScale);
  const btn = 'tb !h-[26px] !w-auto px-2 text-xs font-semibold';
  return (
    <div role="group" aria-label={t('Text size')} className={`flex flex-none items-center gap-1 ${className}`} data-text-size={scale}>
      <button type="button" className={btn} onClick={() => setTextScale(stepScale(scale, -1))} disabled={stepScale(scale, -1) === scale}
        title={t('Smaller text')} aria-label={t('Smaller text')}>A-</button>
      <input type="range" min={0} max={SCALE_STEPS.length - 1} step={1} value={SCALE_STEPS.indexOf(snapScale(scale))}
        onChange={(e) => setTextScale(SCALE_STEPS[Number(e.target.value)] ?? DEFAULT_SCALE)} aria-label={t('Text size')}
        aria-valuetext={`${Math.round(scale * 100)}%`} className="w-24 flex-none accent-[var(--accent,currentColor)]" data-text-slider />
      <span className="num w-11 text-center text-xs font-medium" aria-live="polite">{Math.round(scale * 100)}%</span>
      <button type="button" className={btn} onClick={() => setTextScale(stepScale(scale, 1))} disabled={stepScale(scale, 1) === scale}
        title={t('Larger text')} aria-label={t('Larger text')}>A+</button>
      <button type="button" className={btn} onClick={() => setTextScale(DEFAULT_SCALE)} disabled={scale === DEFAULT_SCALE}
        title={t('Text size back to 100%')} aria-label={t('Text size back to 100%')}>↺</button>
    </div>
  );
}
