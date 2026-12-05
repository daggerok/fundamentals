/// <reference lib="esnext" />
// A read-only fact of the company header (U4): a small name and its value, a link when it opens a page on sec.gov, a
// button when it starts something of the app (⇄ Compare). Drawn
// like the inactive Pill (ui/Pill.tsx) so the header and the toolbar look like one family; one component for every fact
// (rules/reusable-components.md)
import * as React from 'react';

export const Chip = ({
  name,
  value,
  href,
  title,
  data,
  onClick,
  clip,
}: {
  name: React.ReactNode;
  value: string;
  /** opens in a new tab (sec.gov) */
  href?: string;
  title?: string;
  /** a data-chip attribute for tests and shots */
  data?: string;
  /** a button of the app (⇄ Compare) instead of a fact */
  onClick?: () => void;
  /** a long value (an industry name) ends with … at the width of the header instead of running out of it; the title says it whole */
  clip?: boolean;
}) => {
  const box = `inline-flex items-baseline gap-1 rounded-md border px-2 py-0.5 text-xs leading-5 whitespace-nowrap bg-slate-100 border-slate-200 dark:bg-slate-800 dark:border-slate-700${clip ? ' max-w-full min-w-0' : ''}`;
  const label = <span className="text-slate-500 dark:text-slate-400">{name}</span>;
  const text = value && <span className={`num font-semibold text-slate-800 dark:text-slate-100${clip ? ' truncate min-w-0' : ''}`}>{value}</span>;
  if (onClick)
    return (
      <button type="button" onClick={onClick} title={title} className={`${box} cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 keys-focus:border-[var(--brand-ring)]`} data-chip={data}>
        {label}
        {text}
      </button>
    );
  if (href)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" title={title} className={`${box} hover:underline`} data-chip={data}>
        {label}
        {text}
      </a>
    );
  return (
    <span title={title} className={box} data-chip={data}>
      {label}
      {text}
    </span>
  );
};
