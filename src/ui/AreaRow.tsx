/// <reference lib="esnext" />
// One area of the company verdict in the verdict panel's list (Fable UI/UX spec 2026-12-04,
// reports/2026-12-04-fundamentals-verdict-panel-spec.ru.md): a tab that shows the area's lead charts beside the list.
// From md up a row: the glyph, the name, a meter (a segment per lead row in its verdict's colour) and the area's weight;
// on a phone a pill with the glyph and the name in a row that scrolls sideways. One Tab stop for the list, the arrows,
// Home and End move the choice (ui/radioKeys.ts onTabKey)
import * as React from 'react';
import { t } from '../app/i18n';
import { AREA_WEIGHT, areaMeter, type AreaScore } from '../app/scorecard';
import { VerdictGlyph } from './VerdictMark';
import { areaName } from './verdict-words';

// a phone draws each area as a bordered pill, from md up a row has no border
const PICKED = 'bg-[var(--brand-soft)] text-[var(--brand-ink)] font-semibold border-[var(--brand-line)] md:border-transparent';
const IDLE = 'border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 md:border-transparent md:dark:border-transparent';

export function AreaRow({ a, selected, onSelect }: { a: AreaScore; selected: boolean; onSelect: () => void }) {
  const box = React.useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={box}
      type="button"
      role="tab"
      id={`verdict-tab-${a.area}`}
      aria-selected={selected}
      aria-controls="verdict-area"
      tabIndex={selected ? 0 : -1}
      onClick={() => { onSelect(); box.current?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }); }}
      className={`inline-flex flex-none items-center gap-1.5 rounded-full border px-2.5 py-1 text-left text-xs whitespace-nowrap outline-none transition-colors keys-focus:ring-2 keys-focus:ring-[var(--brand-ring)] md:grid md:w-full md:grid-cols-[1.25rem_minmax(0,1fr)_auto_2.5rem] md:items-center md:gap-x-2.5 md:rounded-lg md:px-3 md:py-2 md:text-sm ${selected ? PICKED : IDLE} ${a.verdict === 'none' ? 'opacity-60' : ''}`}
      data-area={a.area}
    >
      <span className="inline-flex w-5 justify-center">{a.verdict === 'none' ? <span aria-hidden="true" style={{ color: 'var(--verdict-none)' }}>·</span> : <VerdictGlyph verdict={a.verdict} />}</span>
      <span className="min-w-0 truncate">{areaName(a.area)}</span>
      <span aria-hidden="true" className="hidden gap-0.5 md:flex">
        {areaMeter(a).map((v, i) => <span key={i} className="h-1.5 w-4 rounded-full" style={{ background: v === 'none' ? 'var(--verdict-none-fill)' : `var(--verdict-${v})` }} />)}
      </span>
      <span className="num hidden text-right text-xs font-normal text-slate-500 md:block dark:text-slate-400" title={t('Weight in the company verdict')}>{AREA_WEIGHT[a.area]}%</span>
    </button>
  );
}
