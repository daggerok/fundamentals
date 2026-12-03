/// <reference lib="esnext" />
// The phone toolbar (UI review U1): ☰ left of the search field, the theme button right of the load button, the row of
// icon buttons folded away. ☰ slides that row down from under the search row and turns into ✕, and the theme button
// travels from beside the search field to its place in the row; ✕ plays all of it backwards. From sm up nothing here is
// drawn (index.css hides .burger) and the folded row lies in the toolbar's own row
// copied from accounts src/viewer/ui/MobileMenu.tsx, pattern phone navbar
import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { t } from '../app/i18n';
import { sameOffset, slotOffset, type Offset } from '../app/travel';

/** ☰ that turns into ✕: three bars, the outer two cross and the middle one fades */
export function MenuToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const label = open ? t('Hide the buttons') : t('Show the buttons');
  return (
    <button type="button" className={`tb burger ${open ? 'open' : ''}`} aria-expanded={open} aria-controls="nav-buttons" title={label} aria-label={label} onClick={onToggle} data-menu-toggle>
      <span className="burger-box" aria-hidden="true"><i /><i /><i /></span>
    </button>
  );
}

/** an empty box of a toolbar button's size that keeps the place the traveling button moves to */
export function Slot({ slot }: { slot: React.Ref<HTMLSpanElement> }) {
  return <span ref={slot} className="block h-9 w-9 flex-none" aria-hidden="true" />;
}

/**
 * The control that lives in one of two slots: `home` (beside the search field) and `away` (in the folded row). It is
 * drawn once, over the toolbar, and moved between them; the places are measured on every draw, since the rows change
 */
export function Traveler({ away, home, target, children }: { away: boolean; home: React.RefObject<HTMLSpanElement | null>; target: React.RefObject<HTMLSpanElement | null>; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ home: Offset; target: Offset } | null>(null);
  // the first placement must not glide in from the corner: the motion is switched on one frame after it
  const [glide, setGlide] = useState(false);
  const measure = () => {
    const within = (box.current?.offsetParent as HTMLElement | null | undefined)?.getBoundingClientRect();
    const h = home.current?.getBoundingClientRect();
    const g = target.current?.getBoundingClientRect();
    if (!within || !h || !g) return;
    const next = { home: slotOffset(h, within), target: slotOffset(g, within) };
    setAt((old) => (old && sameOffset(old.home, next.home) && sameOffset(old.target, next.target) ? old : next));
  };
  useLayoutEffect(measure);
  useEffect(() => {
    if (!at || glide) return undefined;
    const id = requestAnimationFrame(() => setGlide(true));
    return () => cancelAnimationFrame(id);
  }, [at, glide]);
  // the toolbar changes its size without a draw of ours too (a turned phone, a wrapped row)
  useEffect(() => {
    const parent = box.current?.offsetParent;
    if (!parent || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);
  const to = at ? (away ? at.target : at.home) : null;
  return (
    <div ref={box} className={`traveler ${glide ? 'glide' : ''}`} style={{ transform: to ? `translate(${to.x}px, ${to.y}px)` : undefined, visibility: to ? 'visible' : 'hidden' }} data-traveler={away ? 'away' : 'home'}>
      {children}
    </div>
  );
}
