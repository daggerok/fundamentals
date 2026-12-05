/// <reference lib="esnext" />
// copied from accounts src/viewer/ui/GutterScrollbars.tsx (owner 2026-12-04 for fundamentals: the scroll settings of
// accounts), plus the page itself scrolled by the window (`page`): GoFullPage and other full-page captures see only a
// page the window scrolls, so the window's own scrollbar is hidden (index.css) and this one is drawn in its place
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { controlUnder, gutterBars, movedAxes, scrollFor, type Bar, type Rect } from '../app/gutter-bars';
import { gutterSides, type GutterSide } from '../app/gutter-sides';
import { shownMs } from '../app/scroll-shown';
import { useStore } from './useStore';

// The scrollbars of a table box, and of the page itself (ui/App.tsx), drawn in the page's gutters, outside the card
// (app/gutter-bars.ts says where): the box carries `scrollbar-hidden`, so its own bars take no room and cover no value.
// They show while the box scrolls and the seconds chosen in ⚙️ Settings after (app/scroll-shown.ts; only the bars of the
// way it moved: a scroll down shows no sideways bar), and while the pointer is over them; the thumb drags, a press on the
// track moves the thumb there. `frame`: the card around the box (default: the closest .card)
type Dir = 'v' | 'l' | 'h' | 't'; // the right and left gutters scroll down, the bottom and top ones sideways
const across = (d: Dir): boolean => d === 'h' || d === 't';
// the side chosen in ⚙️ Settings for each bar (app/gutter-sides.ts)
const SIDE: Record<Dir, GutterSide> = { v: 'right', l: 'left', h: 'bottom', t: 'top' };
const HIT = 12; // the width a pointer can catch, the thumb itself is thinner (index.css .gutter-bar)

// the last press, wheel turn or key of the reader: the page's bars show only for a scroll they made, so a capture that
// scrolls the window by itself (GoFullPage) draws no bar into its shots
let lastInput = 0;
const INPUT_MS = 1500;
if (typeof window !== 'undefined') {
  const mark = (): void => { lastInput = Date.now(); };
  ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach((type) => window.addEventListener(type, mark, { capture: true, passive: true }));
}

/** `page`: the box is the page the window scrolls (document.documentElement); its track runs along `page()`, the part of
 * the window between the navbar and the footer */
export function GutterScrollbars({ box, frame, page }: { box: React.RefObject<HTMLElement | null>; frame?: React.RefObject<HTMLElement | null>; page?: () => Rect }) {
  const [bars, setBars] = useState<{ v: Bar | null; l: Bar | null; h: Bar | null; t: Bar | null }>({ v: null, l: null, h: null, t: null });
  // which bars are shown: those that scroll down (right, left) and those that scroll sideways (bottom, top)
  const [shown, setShown] = useState({ down: false, across: false });
  const [host, setHost] = useState<HTMLElement | null>(null);
  const drag = useRef<{ dir: Dir; from: number; at: number } | null>(null);
  const sides = useStore(gutterSides);
  const live = useRef(bars);
  live.current = bars;

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    // inside a ⤢ window the bars go into the window, above its dimmed page; inside a sliding panel (⚙️ Settings) into
    // its layer, above the page and its halo
    setHost(el.closest<HTMLElement>('[role="dialog"]') ?? el.closest<HTMLElement>('[data-overlay]') ?? document.body);
    let frameId = 0;
    const measure = (): void => {
      frameId = 0;
      const card = frame?.current ?? el.closest<HTMLElement>('.card') ?? el;
      const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
      setBars(gutterBars(page?.() ?? el.getBoundingClientRect(), card.getBoundingClientRect(), view,
        { top: el.scrollTop, left: el.scrollLeft, height: el.scrollHeight, width: el.scrollWidth, clientHeight: el.clientHeight, clientWidth: el.clientWidth }));
    };
    const soon = (): void => { if (!frameId) frameId = requestAnimationFrame(measure); };
    const hide: { down?: ReturnType<typeof setTimeout>; across?: ReturnType<typeof setTimeout> } = {};
    let before = { top: el.scrollTop, left: el.scrollLeft };
    const show = (way: 'down' | 'across'): void => {
      setShown((s) => (s[way] ? s : { ...s, [way]: true }));
      if (hide[way] !== undefined) clearTimeout(hide[way]);
      hide[way] = setTimeout(() => setShown((s) => ({ ...s, [way]: false })), shownMs());
    };
    const onScroll = (): void => {
      soon();
      if (page && Date.now() - lastInput > INPUT_MS) { before = { top: el.scrollTop, left: el.scrollLeft }; return; }
      const now = { top: el.scrollTop, left: el.scrollLeft };
      const moved = movedAxes(before, now);
      before = now;
      if (moved.down) show('down');
      if (moved.across) show('across');
    };
    // the page's scroll events go to the window, a box's to the box
    const scroller: EventTarget = page ? window : el;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    // the box moves with the page and with panels that slide in above it
    document.addEventListener('scroll', soon, { capture: true, passive: true });
    document.addEventListener('transitionend', soon, true);
    document.addEventListener('animationend', soon, true);
    window.addEventListener('resize', soon);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(soon);
    ro?.observe(el);
    if (el.firstElementChild) ro?.observe(el.firstElementChild);
    ro?.observe(document.body);
    measure();
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      clearTimeout(hide.down);
      clearTimeout(hide.across);
      scroller.removeEventListener('scroll', onScroll);
      document.removeEventListener('scroll', soon, { capture: true });
      document.removeEventListener('transitionend', soon, true);
      document.removeEventListener('animationend', soon, true);
      window.removeEventListener('resize', soon);
      ro?.disconnect();
    };
  }, [box, frame, page]);

  const scrollTo = (dir: Dir, at: number): void => {
    const el = box.current;
    const b = live.current[dir];
    if (!el || !b) return;
    if (!across(dir)) el.scrollTop = scrollFor(b, at, el.scrollHeight, el.clientHeight);
    else el.scrollLeft = scrollFor(b, at, el.scrollWidth, el.clientWidth);
  };
  const down = (dir: Dir) => (e: React.PointerEvent<HTMLDivElement>): void => {
    const b = live.current[dir];
    if (!b || e.button !== 0) return;
    e.preventDefault();
    // a control in the gutter under the track (Clear Filters) gets the press instead of the bar
    const control = controlUnder(document.elementsFromPoint(e.clientX, e.clientY));
    if (control) { control.click(); return; }
    const along = !across(dir) ? e.clientY : e.clientX;
    const onThumb = along >= b.start + b.at && along <= b.start + b.at + b.thumb;
    // a press on the track brings the thumb's middle there, then it drags from there
    const at = onThumb ? b.at : along - b.start - b.thumb / 2;
    if (!onThumb) scrollTo(dir, at);
    drag.current = { dir, from: along, at };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    // over such a control the track shows the hand of a button, not its own arrow
    if (!d) { e.currentTarget.style.cursor = controlUnder(document.elementsFromPoint(e.clientX, e.clientY)) ? 'pointer' : ''; return; }
    scrollTo(d.dir, d.at + (!across(d.dir) ? e.clientY : e.clientX) - d.from);
  };
  const up = (): void => { drag.current = null; };

  const on = (d: Dir): Bar | null => (sides.indexOf(SIDE[d]) >= 0 ? bars[d] : null);
  if (!host || (!on('v') && !on('l') && !on('h') && !on('t'))) return null;
  const track = (dir: Dir, b: Bar) => {
    const v = !across(dir);
    const style: React.CSSProperties = v
      ? { left: b.cross - HIT / 2, top: b.start, width: HIT, height: b.len }
      : { top: b.cross - HIT / 2, left: b.start, height: HIT, width: b.len };
    const thumb: React.CSSProperties = v ? { top: b.at, height: b.thumb } : { left: b.at, width: b.thumb };
    return (
      <div key={dir} className="gutter-bar" data-dir={across(dir) ? 'h' : 'v'} data-side={dir} data-shown={(v ? shown.down : shown.across) || drag.current?.dir === dir ? 'on' : undefined} style={style} aria-hidden="true"
        onPointerDown={down(dir)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="gutter-thumb" style={thumb} />
      </div>
    );
  };
  return createPortal(<>{(['v', 'l', 'h', 't'] as const).map((d) => { const b = on(d); return b && track(d, b); })}</>, host);
}
