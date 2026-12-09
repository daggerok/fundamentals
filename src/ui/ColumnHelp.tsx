/// <reference lib="esnext" />
// What a metric is, where its name stands (owner 2026-12-09: "make the same full screen Guide with the ⓘ jump and bilingual
// search in fundamentals"; copied from accounts src/viewer/ui/ColumnHelp.tsx, pattern in-app-guide): the explanation in the
// themed tooltip of the page (ui/Tip.tsx) while the pointer rests on the name or on its ⓘ, or the keys bring the focus to
// the ⓘ; a click or a tap on the ⓘ opens the Guide at the metric's entry (app/guide.ts openGuide). The name keeps its own
// click: the tooltip lets the pointer through. On a desktop the ⓘ shows on hover and on a key focus, on a touch screen it
// always shows (index.css .guide-link), there is no hover there. Used by the row names of the tables and the titles of the
// charts, one component for both
import * as React from 'react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { KEYS_ATTR } from '../app/focus';
import { guideAsk, openGuide, type GuideAsk } from '../app/guide';
import { t } from '../app/i18n';
import { Tip } from './Tip';
import { metricName } from './words';

/** where the ⓘ of a metric jumps: the search is the name the Guide shows (the row's own label when the metric has no listed name) */
export const metricAsk = (key: string, label: string): GuideAsk => guideAsk(key, metricName(key) ?? label);

const REST_MS = 300; // the pointer rests on the name this long before the tooltip shows, so a pass over the names shows nothing
const TIP_W = 320;

/** the ⓘ: a small ring with an i; the i is drawn by CSS, so the text of a name (copy, export, a screen reader) never gains a stray letter */
const RING = `grid size-3 place-items-center rounded-full border border-current text-[0.5rem] font-semibold not-italic leading-none before:content-['i']`;

/**
 * `children` gets the id of the tooltip while it shows, for the name's aria-describedby. `ask`: where the ⓘ jumps in the
 * Guide. `overlay`: the ⓘ takes no room, it hangs at the top right corner of the name like a footnote mark (a table's row
 * name, whose width is measured from the name); else it stands at the end of the line
 */
export function ColumnHelp({ hint, ask, name, overlay, className = '', children }: { hint?: string; ask: GuideAsk; name: string; overlay?: boolean; className?: string; children: (describedBy: string | undefined) => ReactNode }) {
  const [shown, setShown] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();
  const show = (wait: number) => { clearTimeout(timer.current); if (wait) timer.current = setTimeout(() => setShown(true), wait); else setShown(true); };
  const hide = () => { clearTimeout(timer.current); setShown(false); };
  useEffect(() => {
    if (!shown) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, true);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('scroll', hide, true); };
  }, [shown]);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!hint) return <>{children(undefined)}</>;
  return (
    <span ref={box} className={`guide-host ${overlay ? 'relative' : 'inline-flex items-baseline gap-1'} ${className}`} data-column-help
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(REST_MS); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') hide(); }}>
      {children(shown ? id : undefined)}
      <button type="button" className={`guide-link hit flex-none text-slate-400 [--hit-x:6px] hover:text-[var(--brand)] dark:text-slate-500 ${overlay ? 'absolute -right-3.5 -top-2' : ''}`} aria-label={t('{name} in the Guide', { name })}
        aria-describedby={shown ? id : undefined} data-tip-open={shown ? '' : undefined} data-guide-link={ask.target}
        onFocus={() => { if (document.documentElement.hasAttribute(KEYS_ATTR)) show(0); }} onBlur={hide}
        onClick={(e) => { e.stopPropagation(); hide(); openGuide(ask); }}>
        <span aria-hidden className={RING} />
      </button>
      {shown && (
        <Tip id={id} anchor={box.current} width={TIP_W} data-column-tip>
          <span className="whitespace-pre-line">{hint}</span>
          <span className="text-slate-500 dark:text-slate-400" data-column-tip-guide>{t('ⓘ opens it in the Guide')}</span>
        </Tip>
      )}
    </span>
  );
}
