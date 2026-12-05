/// <reference lib="esnext" />
// A choice of one (the period: Annual, Quarterly, Interim) looks like the view switch (ui/Toggle.tsx): one shared track,
// the chosen segment a raised thumb, the others plain text on the track. The same weight in both states, so the track
// never changes width; the hit areas do not spill on the neighbour segment (`--hit-x: 0`). One component for every such
// row, in the navbar and in Settings (rules/reusable-components.md). Each option says its full name to a screen reader
// (`role="radio"`, `aria-checked`) and in its title, even where only a letter shows (UI review U25)
// copied from accounts src/viewer/ui/Pills.tsx, pattern pills; without OrderPills and the edge-scrolled dense row (no
// row of many options here); plus an option that is switched off with a tip that says why (mode I without 6-K reports),
// and the keys of a radio group: one Tab stop, the arrows move the choice (app/radio-keys.ts, ui/radioKeys.ts)
import * as React from 'react';
import { tabStop } from '../app/radio-keys';
import { onRadioKey } from './radioKeys';

/** the track of a choice of one, shared with ui/Toggle.tsx */
export const TRACK = 'rounded-xl bg-slate-100 p-0.5 [--hit-x:0px] dark:bg-slate-800';
export const segmentClass = (on: boolean): string => `hit whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${on ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white' : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'}`;

/** `labelOf` draws the option (it may be a letter on a phone and a word from sm up), `nameOf` is its full name */
export function Pills<T extends string>({ items, value, label, labelOf, nameOf, offOf, onChange, className = '', grow = false }: {
  items: readonly T[];
  value: T;
  label: string;
  labelOf: (v: T) => React.ReactNode;
  nameOf: (v: T) => string;
  /** why an option cannot be chosen now, or null when it can */
  offOf?: (v: T) => string | null;
  onChange: (v: T) => void;
  className?: string;
  /** on a phone the track fills its row and the options share it evenly (the navbar's period under the search field) */
  grow?: boolean;
}) {
  const stop = tabStop(items.length, items.indexOf(value), (i) => !!offOf?.(items[i]!));
  return (
    <div className={`flex w-fit max-w-full flex-wrap ${grow ? 'max-sm:w-full max-sm:flex-nowrap' : ''} ${TRACK} ${className}`} role="radiogroup" aria-label={label} onKeyDown={onRadioKey} data-pills>
      {items.map((v, i) => {
        const off = offOf?.(v) ?? null;
        const name = off ? `${nameOf(v)}: ${off}` : nameOf(v);
        return (
          <button key={v} type="button" role="radio" aria-checked={v === value} aria-label={name} title={name} disabled={!!off} tabIndex={i === stop ? 0 : -1} onClick={() => onChange(v)}
            className={`${segmentClass(v === value)} ${grow ? 'max-sm:flex-1 max-sm:text-center' : ''} disabled:cursor-not-allowed disabled:opacity-40`} data-pill={v}>{labelOf(v)}</button>
        );
      })}
    </div>
  );
}
