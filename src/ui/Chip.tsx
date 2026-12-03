/// <reference lib="esnext" />
// A read-only fact of the company header (U4): a small name and its value, a link when it opens a page on sec.gov. Drawn
// like the inactive Pill (ui/Pill.tsx) so the header and the toolbar look like one family; one component for every fact
// (rules/reusable-components.md)
import * as React from 'react';

export const Chip = ({
  name,
  value,
  href,
  title,
  dark,
  data,
}: {
  name: string;
  value: string;
  /** opens in a new tab (sec.gov) */
  href?: string;
  title?: string;
  dark: boolean;
  /** a data-chip attribute for tests and shots */
  data?: string;
}) => {
  const box = `inline-flex items-baseline gap-1 rounded-md border px-2 py-0.5 text-xs leading-5 whitespace-nowrap ${
    dark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
  }`;
  const label = <span className={dark ? 'text-slate-400' : 'text-slate-500'}>{name}</span>;
  const text = <span className={`num font-semibold ${dark ? 'text-slate-100' : 'text-slate-800'}`}>{value}</span>;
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
