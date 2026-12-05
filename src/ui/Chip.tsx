/// <reference lib="esnext" />
// A read-only fact of the company header (U4): a small name and its value, a link when it opens a page on sec.gov. A
// button of the app (Compare) is ui/ActionChip.tsx in the same box. Drawn
// like the inactive Pill (ui/Pill.tsx) so the header and the toolbar look like one family; one component for every fact
// (rules/reusable-components.md)
import * as React from 'react';

/** the box of a header chip: the facts here, ActionChip and the Stocks split chip (ui/StocksLink.tsx) */
export const CHIP_BOX = 'inline-flex items-baseline gap-1 rounded-md border px-2 py-0.5 text-xs leading-5 whitespace-nowrap bg-slate-100 border-slate-200 dark:bg-slate-800 dark:border-slate-700';

export const Chip = ({
  name,
  value,
  href,
  title,
  data,
  clip,
  dataSource,
}: {
  name: React.ReactNode;
  value: string;
  /** opens in a new tab (sec.gov) */
  href?: string;
  title?: string;
  /** a data-chip attribute for tests and shots */
  data?: string;
  /** a long value (an industry name) ends with … at the width of the header instead of running out of it; the title says it whole */
  clip?: boolean;
  /** a data-source attribute (cache or live) of the Data chip, for tests and styling */
  dataSource?: string;
}) => {
  const box = `${CHIP_BOX}${clip ? ' max-w-full min-w-0' : ''}`;
  const label = <span className="text-slate-500 dark:text-slate-400">{name}</span>;
  const text = value && <span className={`num font-semibold text-slate-800 dark:text-slate-100${clip ? ' truncate min-w-0' : ''}`}>{value}</span>;
  if (href)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" title={title} className={`${box} hover:underline`} data-chip={data} data-source={dataSource}>
        {label}
        {text}
      </a>
    );
  return (
    <span title={title} className={box} data-chip={data} data-source={dataSource}>
      {label}
      {text}
    </span>
  );
};
