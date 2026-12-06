/// <reference lib="esnext" />
// ⤢: the button that opens something big in a window over the page (ui/Zoom.tsx). One button for every place that has
// it (rules/reusable-components.md): a section card's table (ui/Card.tsx), each chart of a section (ui/MetricChart.tsx) and each chart of Compare (ui/CompareChart.tsx);
// the Stocks app opens with a window icon instead, nothing of the page grows there (ui/StocksLink.tsx). The line icon, "Open big" as its title and a name for a screen
// reader (`label`, when there are many of them on the page); a card corner button unless `className` says otherwise.
// No ring after a click, only for the keys (app/focus.ts trackKeys, CORNER_BUTTON)
import * as React from 'react';
import { t } from '../app/i18n';
import { CORNER_BUTTON, ExpandIcon } from './icons';

type Props = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'type'> & {
  ref?: React.Ref<HTMLButtonElement>;
  /** what a screen reader says, "Open big" when not given */
  label?: string;
};

export function ZoomButton({ label, title, className = CORNER_BUTTON, ref, ...rest }: Props) {
  const name = label ?? t('Open big');
  return (
    <button ref={ref} type="button" className={className} title={title ?? name} aria-label={name} {...rest}>
      <ExpandIcon />
    </button>
  );
}
