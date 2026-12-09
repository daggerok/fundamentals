/// <reference lib="esnext" />
// The themed tooltip over the page at its anchor (copied from accounts src/viewer/ui/Tip.tsx, pattern in-app-guide; the
// look is that of the provenance tooltip of a cell, ui/ProvenanceTip.tsx): drawn while it is mounted, on the side of the
// anchor with more room (app/tip-spot.ts), kept inside the window and following the anchor on a scroll or a resize. It goes
// into the ⤢ window that holds the anchor, else into the body, so a clipped table or a window never cuts it. The owner of
// the anchor decides when it shows and wires `id` into the anchor's `aria-describedby`
import * as React from 'react';
import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { tipSpot, type TipSpot } from '../app/tip-spot';

const TIP_CLASS = 'fixed z-[70] flex flex-col gap-1.5 overflow-auto rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-5 text-slate-700 shadow-xl dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200';

export function Tip({ id, anchor, width = 320, children, ...data }: {
  id: string;
  anchor: HTMLElement | null;
  width?: number;
  children: React.ReactNode;
} & { [k: `data-${string}`]: string | boolean | undefined }) {
  const [spot, setSpot] = useState<TipSpot | null>(null);
  const [wide, setWide] = useState(width);
  useLayoutEffect(() => {
    if (!anchor) return undefined;
    let frame = 0;
    const place = () => {
      frame = 0;
      const w = Math.min(width, window.innerWidth - 16);
      setWide(w);
      setSpot(tipSpot({ anchor: anchor.getBoundingClientRect(), width: w, view: { width: window.innerWidth, height: window.innerHeight } }));
    };
    const later = () => { if (!frame) frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(place) : (place(), 0); };
    place();
    window.addEventListener('scroll', later, true);
    window.addEventListener('resize', later);
    return () => {
      if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
      window.removeEventListener('scroll', later, true);
      window.removeEventListener('resize', later);
    };
  }, [anchor, width]);
  if (!anchor || !spot) return null;
  // the pointer passes through it: a tip must never stand in the way of a click (a sort, the ⓘ)
  return createPortal(
    <div id={id} role="tooltip" className={`${TIP_CLASS} pointer-events-none`} style={{ left: spot.left, top: spot.top, bottom: spot.bottom, maxHeight: spot.maxHeight, width: wide }} {...data}>
      {children}
    </div>,
    anchor.closest('[role="dialog"]') ?? document.body,
  );
}
