/// <reference lib="esnext" />
// A panel that slides down under the toolbar and back up (pattern slide-down-panels, its overlay form): it lies OVER the
// page, so the cards and the tables stay where they are and measure nothing again. It takes no room (a box of no height
// under the toolbar), is as tall as its content down to the footer strip and scrolls inside past that. Its button, ✕ and
// Escape close it; a press on the page under it does not (owner 2026-12-03: menus stay open until explicitly toggled,
// Escape closes). `tools` sit right after the title
// copied from accounts src/viewer/ui/SlidePanel.tsx, pattern slide-down-panels; without the press-on-the-page close, the
// words as props until the i18n move (closeLabel), the box under fundamentals' sticky toolbar instead of a sticky one
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { panelRoom } from '../app/overlay';

export function SlidePanel({ open, title, closeLabel, onClose, id, children, tools }: { open: boolean; title: string; closeLabel: string; onClose: () => void; id: string; children: React.ReactNode; tools?: React.ReactNode }) {
  const box = useRef<HTMLElement>(null);
  const [room, setRoom] = useState<number | undefined>(undefined);
  const close = useRef(onClose);
  close.current = onClose;

  // the height it may take: from its own top down to the footer strip; its top moves on a phone where the page scrolls
  useEffect(() => {
    if (!open) return undefined;
    const measure = () => {
      const el = box.current;
      if (!el) return;
      const foot = document.querySelector('footer')?.getBoundingClientRect().height ?? 0;
      setRoom(panelRoom(el.getBoundingClientRect().top, window.innerHeight, foot));
    };
    measure();
    window.addEventListener('resize', measure);
    document.addEventListener('scroll', measure, { capture: true, passive: true });
    return () => { window.removeEventListener('resize', measure); document.removeEventListener('scroll', measure, { capture: true }); };
  }, [open]);

  // Esc closes it, except while a window is open above (its Esc is its own). Focus inside goes back to the button that
  // opened it
  useEffect(() => {
    if (!open) return undefined;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[role="dialog"]')) return;
      if (box.current?.contains(document.activeElement)) document.querySelector<HTMLElement>(`[aria-controls="${id}"]`)?.focus();
      close.current();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [open, id]);

  return (
    <div className="absolute inset-x-0 top-full z-[45] h-0" data-overlay={id}>
      {/* the gap above is padding inside the sliding part, so it opens and closes with the panel in one motion; closed it
          is inert: its fields leave the Tab order and the screen reader */}
      <div id={id} className={`slide-wrap absolute inset-x-0 top-0 ${open ? 'open' : ''}`} inert={!open}>
        <div className="slide-inner">
          {/* the gutters are inside the sliding part, so its halo has room on every side; they let a press through to the
              page under them */}
          <div className="pointer-events-none p-4 xl:px-8">
          {/* a soft halo one gutter wide around the panel: the page under it blurred and dimmed at the border, clear
              again at the gutter's end (index.css .panel-halo) */}
          <div className="pointer-events-auto relative">
          <span aria-hidden className="panel-halo" />
          {/* the look of the toolbar: the same background, border and corner, plus a shadow that lifts it off the page */}
          <section ref={box} aria-label={title} style={{ maxHeight: room }} className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl shadow-slate-900/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:shadow-black/60">
            <div className="panel-head shrink-0">
              <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                <h2 className="text-sm font-semibold">{title}</h2>
                {tools}
              </div>
              <button type="button" className="tb self-start" title={closeLabel} aria-label={closeLabel} onClick={onClose}>✕</button>
            </div>
            <div className="min-h-0 overflow-y-auto px-6 py-4" data-panel-body>{children}</div>
          </section>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
