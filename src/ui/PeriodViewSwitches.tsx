/// <reference lib="esnext" />
// The period switch and the view switch side by side, as the navbar of the full page draws them and the embed mode's head
// row (owner 2026-12-09): one component for both (rules/reusable-components.md). A phone: one row as wide as its parent,
// the period filling it and the view at its right end
import * as React from 'react';
import type { Period, PeriodOff } from '../app/period';
import type { View } from '../app/prefs';
import { PeriodPills } from './PeriodPills';
import { TextSizeStepper } from './TextSizeStepper';
import { ViewToggle } from './ViewToggle';

export function PeriodViewSwitches({ period, onPeriod, offOf, view, onView }: {
  period: Period;
  onPeriod: (p: Period) => void;
  offOf: (p: Period) => PeriodOff | null;
  view: View;
  onView: (v: View) => void;
}) {
  return (
    <div className="ml-auto flex flex-none flex-wrap items-center justify-end gap-2 sm:gap-3 max-sm:grid max-sm:w-full max-sm:grid-cols-[minmax(0,1fr)_auto]" data-switches>
      <PeriodPills value={period} onChange={onPeriod} offOf={offOf} scope="page" />
      <ViewToggle view={view} setView={onView} />
      <TextSizeStepper />
    </div>
  );
}
