/// <reference lib="esnext" />
// A card of the dashboard: the title in the brand colour, its tools and ⤢. `expand` is the card's big view, opened over
// the page by ⤢ (ui/Zoom.tsx); `lead` sits right after the title (a section's unit), `tools` at the top right corner,
// `bigTools` only in the big view. On a phone ⤢ stays on the title's line at the far right and the chips go below,
// right-aligned (index.css .card-head)
// copied from accounts src/viewer/ui/Card.tsx, pattern cards (without the new-data pulse and the view transition name;
// the cards sit in a flex column with its own gaps, so no bottom margin)
import * as React from 'react';
import { useRef, useState } from 'react';
import { t } from '../app/i18n';
import { CORNER_BUTTON, ExpandIcon } from './icons';
import { Zoom } from './Zoom';

export function Card({ id, title, titleHint, children, tools, lead, expand, bigTools }: { id: string; title: string; titleHint?: string; children: React.ReactNode; tools?: React.ReactNode; lead?: React.ReactNode; expand?: React.ReactNode; bigTools?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);
  return (
    <section ref={box} className="card flex w-full flex-col gap-3" data-card={id}>
      <div className="card-head flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="text-lg font-semibold" style={{ color: 'var(--brand)' }} title={titleHint}>{title}</h2>
        {lead}
        <span className="card-tools -my-1 ml-auto flex items-center gap-2">{tools}{expand && <button type="button" className={CORNER_BUTTON} title={t('Open big')} aria-label={t('Open big')} onClick={() => setOpen(true)} data-expand><ExpandIcon /></button>}</span>
      </div>
      {children}
      <Zoom open={open} title={title} tools={lead || tools || bigTools ? <>{lead}{bigTools}{tools}</> : undefined} origin={box} onClose={() => setOpen(false)}>{expand ?? children}</Zoom>
    </section>
  );
}
