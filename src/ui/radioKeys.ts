/// <reference lib="esnext" />
// The key handler of a choice of one (ui/Pills.tsx, ui/PalettePicker.tsx): an arrow, Home or End moves the focus to
// the option app/radio-keys.ts names and chooses it (the choice follows the focus, WAI-ARIA radio group); a switched-off
// option is skipped. With the tabIndex of tabStop() on each option the group is one Tab stop
import type * as React from 'react';
import { radioStep } from '../app/radio-keys';

export const onRadioKey = (e: React.KeyboardEvent<HTMLElement>): void => step(e, '[role="radio"]');
/** the same keys for a list of tabs (the areas of the verdict panel, ui/AreaRow.tsx): the choice follows the focus */
export const onTabKey = (e: React.KeyboardEvent<HTMLElement>): void => step(e, '[role="tab"]');

function step(e: React.KeyboardEvent<HTMLElement>, selector: string): void {
  const radios = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(selector));
  const at = radios.indexOf(e.target as HTMLButtonElement);
  if (at < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
  const next = radioStep(radios.length, at, e.key, (i) => radios[i]!.disabled);
  if (next === null) return;
  e.preventDefault();
  radios[next]!.focus();
  radios[next]!.click();
}
