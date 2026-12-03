/// <reference lib="esnext" />
// The one provenance tooltip of the page and its state (F16). The tables never re-render for it: the App hands the mouse
// events of the sections to `api` (event delegation, cells marked td[data-cell][data-col]), the hovered cell is marked
// with a data-tip-on attribute (index.css paints it), and only this small component draws. A hover shows it, leaving
// the cell and the tooltip hides it; a click on a cell pins it (touch screens), the ✕ of the tooltip or Esc closes it
import * as React from 'react';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { type CellInfo, ProvenanceTip } from './ProvenanceTip';

export type CellTipApi = {
  over: (e: React.MouseEvent) => void;
  out: (e: React.MouseEvent) => void;
  click: (e: React.MouseEvent) => void;
};

type Shown = { el: HTMLElement; key: string; col: number; pinned: boolean };

const ON = 'data-tip-on';
/** the delay before a tooltip the pointer left goes away, so the pointer can move into it and click a link */
const HIDE_MS = 150;

const cellOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('td[data-cell]') : null;

export const CellTipHost = ({
  api,
  infoOf,
  cik,
  tr,
  dark,
  reset,
}: {
  api: React.Ref<CellTipApi>;
  /** what the tooltip of a cell says: the row key and column index of the cell */
  infoOf: (key: string, col: number) => CellInfo | null;
  cik: string;
  tr: (key: string) => string;
  dark: boolean;
  /** a change of it (company, mode, view, language) closes the tooltip */
  reset: unknown;
}) => {
  const [shown, setShown] = useState<Shown | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const keep = () => window.clearTimeout(timer.current);
  const drop = () => {
    keep();
    timer.current = window.setTimeout(() => setShown((was) => (was?.pinned ? was : null)), HIDE_MS);
  };
  const at = (el: HTMLElement, pinned: boolean): Shown => ({ el, key: el.dataset.cell || '', col: Number(el.dataset.col), pinned });
  useImperativeHandle(api, () => ({
    over: (e) => {
      const el = cellOf(e.target);
      if (!el) return;
      keep();
      setShown((was) => (was?.pinned || was?.el === el ? was : at(el, false)));
    },
    out: (e) => {
      const el = cellOf(e.target);
      if (el && !(e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) drop();
    },
    click: (e) => {
      const el = cellOf(e.target);
      if (!el) return;
      keep();
      setShown((was) => (was?.pinned && was.el === el ? null : at(el, true)));
    },
  }));
  // the marked cell follows the tooltip
  useEffect(() => {
    if (!shown) return;
    shown.el.setAttribute(ON, '');
    return () => shown.el.removeAttribute(ON);
  }, [shown?.el]);
  useEffect(() => setShown(null), [reset]);
  useEffect(() => {
    if (!shown) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShown(null);
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [!!shown]);
  useEffect(() => () => keep(), []);
  const info = shown && shown.el.isConnected ? infoOf(shown.key, shown.col) : null;
  if (!shown || !info) return null;
  return (
    <ProvenanceTip
      anchor={shown.el}
      info={info}
      cik={cik}
      pinned={shown.pinned}
      tr={tr}
      dark={dark}
      onEnter={keep}
      onLeave={drop}
      onClose={() => setShown(null)}
    />
  );
};
