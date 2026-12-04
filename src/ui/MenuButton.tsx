/// <reference lib="esnext" />
// A button that opens a short list of actions under itself (⬇ Export of a section card). A click on an item, the button
// again or Esc closes it; ArrowDown and ArrowUp walk the items. A press elsewhere on the page leaves it open: menus here
// close on Escape and their own button only (owner decision Q2, 2026-12-03, as the Settings and Debug panels)
// copied from accounts src/viewer/ui/MenuButton.tsx, pattern reusable-components; without the outside click (Q2), plus
// `disabled` for a card with nothing to export (controls stay on an empty card). With `icon` it is an icon button
// (ui/icons.tsx ICON_BUTTON) whose `title` is its tooltip and its name for a screen reader (owner 2026-12-04: an icon
// for Export, the word in the tooltip)
import * as React from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { ICON_BUTTON } from './icons';

export interface MenuItem { key: string; label: string; hint?: string }

export function MenuButton({ label, icon, title, items, active, disabled, onPick, name }: { label?: string; icon?: React.ReactNode; title?: string; items: MenuItem[]; active?: boolean; disabled?: boolean; onPick: (key: string) => void; name: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // the list hangs from the button's right edge (the button sits at a card's right corner), or from its left edge when
  // that would leave the window
  const [left, setLeft] = useState(false);
  useLayoutEffect(() => {
    if (!open) { setLeft(false); return; }
    const r = menu.current?.getBoundingClientRect();
    if (r && r.left < 8) setLeft(true);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); box.current?.querySelector<HTMLButtonElement>('[aria-haspopup]')?.focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = Array.from(box.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const down = e.key === 'ArrowDown';
    list[at < 0 ? (down ? 0 : list.length - 1) : (at + (down ? 1 : list.length - 1)) % list.length]?.focus();
  };
  return (
    // an icon button at the far end of a card head takes the corner place of ⤢ (CORNER_BUTTON's -5 px), so it lines up with
    // the ⤢ of the charts below it
    <div ref={box} className={`relative${icon ? ' last:-mr-[5px]' : ''}`} onKeyDown={onKey} data-menu={name}>
      <button type="button" className={icon ? `${ICON_BUTTON}${active || open ? ' !text-[var(--brand)]' : ''}` : `btn sm ${active || open ? 'active' : ''}`} aria-haspopup="menu" aria-expanded={open}
        title={title} aria-label={icon ? title : undefined} disabled={disabled} onClick={() => setOpen((v) => !v)}>
        {icon ?? label}
      </button>
      {open && (
        <div ref={menu} role="menu" className={`absolute ${left ? 'left-0' : 'right-0'} top-full z-30 mt-1 min-w-56 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-600 dark:bg-slate-800`} data-align={left ? 'left' : 'right'}>
          {items.map((it) => (
            <button key={it.key} type="button" role="menuitem" data-menu-item={it.key} onClick={() => { setOpen(false); onPick(it.key); }}
              className="block w-full rounded-md px-3 py-2 text-left text-xs hover:bg-slate-100 focus:bg-slate-100 focus:outline-none dark:hover:bg-slate-700 dark:focus:bg-slate-700">
              <div className="font-medium text-slate-800 dark:text-slate-100">{it.label}</div>
              {it.hint && <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{it.hint}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
