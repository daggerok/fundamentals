/// <reference lib="esnext" />
// The sideways scrolling box of a statement table. It opens at its right end, where the newest periods are (UI review
// U15), and goes there again when its columns change (another company, mode or currency); a scroll by the reader stays
// until then. The columns keep the oldest first order. It is also bounded in height (U16): its card fits what the
// page shows between the navbar and the footer (`--main-h`, ui/useViewHeight.ts) with one gutter above it, the rest of the card measured
// (app/box-max.ts), so the period row, sticky at its top (ui/MetricTable.tsx), stays in view while the rows scroll; in
// the big view of ⤢ (outside that part) at most the window's height less 7 rem, and the full screen window shrinks the box to the room it has (a flex item that scrolls may shrink). Its scrollbars lie in the page's gutters outside
// the card, in the accounts style (ui/GutterScrollbars.tsx, owner 2026-12-03: the grey bar at the card's edge "is not by
// style"): the box has none of its own, so a bar never takes room from the last column or moves the table
import * as React from 'react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { BOX_MAX, boxMax } from '../app/box-max';
import { endScrollLeft } from '../app/scroll-end';
import { watchScrollFade } from '../app/scroll-fade';
import { GutterScrollbars } from './GutterScrollbars';

/** the box's max-height for the card around it, measured; nothing in the big view of ⤢ (no main part around it) */
function fitHeight(el: HTMLElement): void {
  const scroll = el.closest<HTMLElement>('[data-scroll]');
  const card = el.closest<HTMLElement>('[data-card]');
  if (!scroll || !card || !scroll.contains(card)) return;
  const rest = card.getBoundingClientRect().height - el.getBoundingClientRect().height;
  // the gutter above the first card: the top padding of the main part's column (16 px, 24 px from lg)
  const column = scroll.firstElementChild;
  const gutter = column ? parseFloat(getComputedStyle(column).paddingTop) : 0;
  const next = boxMax(rest, gutter);
  if (el.style.maxHeight !== next) el.style.maxHeight = next;
}

export function TableBox({ columns, className, children }: { columns: string; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => watchScrollFade(box.current), []);
  // before the paint, so the first frame already shows the newest periods
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = endScrollLeft(el.scrollWidth, el.clientWidth);
  }, [columns]);
  // after every draw (the language changes the head and the "No data" line) and whenever the card changes size (a
  // narrower window wraps its head); a new max-height changes only the box, so the measure settles at once
  useLayoutEffect(() => {
    if (box.current) fitHeight(box.current);
  });
  useEffect(() => {
    const el = box.current;
    const card = el?.closest<HTMLElement>('[data-card]');
    if (!el || !card || typeof ResizeObserver === 'undefined') return undefined;
    const seen = new ResizeObserver(() => fitHeight(el));
    seen.observe(card);
    return () => seen.disconnect();
  }, []);
  return (
    <>
      <GutterScrollbars box={box} />
      <div ref={box} className={`scrollbar-hidden overflow-auto ${className ?? ''}`} style={{ maxHeight: BOX_MAX }} data-table-box>
        {children}
      </div>
    </>
  );
}
