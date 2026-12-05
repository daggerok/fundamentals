/// <reference lib="esnext" />
// A button of the app in the company header (Compare): the box of a header fact (ui/Chip.tsx CHIP_BOX) with a line icon
// and a word, so it reads as an action next to the facts, not as one more fact; the brand colour on hover and for the keys,
// a short press-in on a click, never a ring after it (app/focus.ts trackKeys)
import * as React from 'react';
import { CHIP_BOX } from './Chip';

export const ActionChip = ({ icon, text, title, onClick, data }: {
  icon: React.ReactNode;
  text: string;
  title?: string;
  onClick: () => void;
  /** a data-chip attribute for tests, shots and the view transition (index.css .vt-compare) */
  data?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`${CHIP_BOX} !items-center cursor-pointer font-semibold text-slate-700 outline-none transition-[color,border-color,transform] duration-150 hover:border-[var(--brand-ring)] hover:text-[var(--brand)] active:scale-95 keys-focus:border-[var(--brand-ring)] keys-focus:text-[var(--brand)] dark:text-slate-200`}
    data-chip={data}
  >
    {icon}
    {text}
  </button>
);
