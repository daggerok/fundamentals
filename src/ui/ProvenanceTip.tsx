/// <reference lib="esnext" />
// The provenance of a table cell (financial review F16): concept, form, filed date and accession number with a link to
// the filing on sec.gov, or how a derived value is built. ONE tooltip element for the page, placed at the cell the
// pointer is on (a quarterly table holds thousands of cells, so no element per cell); a click on a cell pins it, ✕ or
// Esc closes it. The App finds the cell by event delegation (td[data-cell][data-col])
import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';
import { filingUrl, filingsOf, type Provenance } from '../app/provenance';

/** what the tooltip of one cell says */
export type CellInfo = {
  /** row name and column label: "Revenue, 2026 Q4" */
  title: string;
  /** the cell's text with its unit, or the n/m reason */
  value: string;
  /** why an n/m cell has no number */
  note?: string;
  /** a value no filing reports for its own period: how it is built (Δ FY minus 9 months, a formula, the TTM sum) */
  how?: string;
  prov?: Provenance;
};

const GAP = 4;
const EDGE = 8;

/** where the tooltip goes: under the cell, right edges aligned, above it when there is no room below, inside the viewport */
export function placeTip(cell: { top: number; bottom: number; right: number }, tip: { width: number; height: number }, view: { width: number; height: number }) {
  const left = Math.max(EDGE, Math.min(cell.right - tip.width, view.width - tip.width - EDGE));
  const below = cell.bottom + GAP;
  const top = below + tip.height <= view.height - EDGE ? below : Math.max(EDGE, cell.top - GAP - tip.height);
  return { left, top };
}

export const ProvenanceTip = ({
  anchor,
  info,
  cik,
  pinned,
  tr,
  dark,
  onEnter,
  onLeave,
  onClose,
}: {
  anchor: HTMLElement;
  info: CellInfo;
  cik: string;
  pinned: boolean;
  tr: (key: string) => string;
  dark: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onClose: () => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  // placed straight on the element after every render and on every scroll or resize: no state, no extra render
  useLayoutEffect(() => {
    const place = () => {
      const el = ref.current;
      if (!el) return;
      const at = placeTip(anchor.getBoundingClientRect(), { width: el.offsetWidth, height: el.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
      el.style.left = `${at.left}px`;
      el.style.top = `${at.top}px`;
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  });
  const p = info.prov;
  const muted = dark ? 'text-slate-400' : 'text-slate-500';
  const link = dark ? 'text-sky-300 hover:underline' : 'text-sky-700 hover:underline';
  const row = (name: string, value: React.ReactNode, data?: string) => (
    <div className="flex gap-2" data-tip-row={data}>
      <span className={`shrink-0 ${muted}`}>{name}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{value}</span>
    </div>
  );
  const filings = filingsOf(p);
  return (
    <div
      ref={ref}
      role="tooltip"
      id="provenance-tip"
      data-provenance-tip={pinned ? 'pinned' : ''}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className={`fixed z-50 w-max max-w-[min(24rem,calc(100vw-16px))] rounded-lg border px-3 py-2 text-xs leading-5 shadow-xl ${
        dark ? 'bg-slate-900 border-slate-600 text-slate-100' : 'bg-white border-slate-300 text-slate-800'
      }`}
      style={{ left: -9999, top: -9999 }}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 font-semibold">{info.title}</div>
        {pinned && (
          <button type="button" onClick={onClose} aria-label={tr('settings.close')} className={`ml-auto -mr-1 px-1 leading-5 ${muted} hover:opacity-80`}>
            ✕
          </button>
        )}
      </div>
      <div className="num font-semibold">{info.value}</div>
      {info.note && <div className={`max-w-full [overflow-wrap:anywhere] ${muted}`} data-tip-row="note">{info.note}</div>}
      {info.how && row(tr('prov.derived'), info.how, 'how')}
      {p && !info.how && row(tr('prov.kind'), tr(p.derived ? 'prov.derived' : 'prov.reported'), 'kind')}
      {p && row(tr('prov.concept'), <span className="font-mono">{p.concept}</span>, 'concept')}
      {p?.end && row(tr('prov.period'), p.start ? `${p.start} - ${p.end}` : p.end, 'period')}
      {p?.form && row(tr('prov.form'), p.filed ? `${p.form}, ${tr('prov.filed')} ${p.filed}` : p.form, 'form')}
      {filings.length > 0 &&
        row(
          tr(filings.length > 1 ? 'prov.filings' : 'prov.accn'),
          <span className="flex flex-col">
            {filings.map((accn) => (
              <a key={accn} href={filingUrl(cik, accn)} target="_blank" rel="noopener noreferrer" className={`font-mono ${link}`}>
                {accn}
              </a>
            ))}
          </span>,
          'accn',
        )}
    </div>
  );
};
