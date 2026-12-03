/// <reference lib="esnext" />
// The sideways scrolling box of a statement table. It opens at its right end, where the newest periods are (UI review
// U15), and goes there again when its columns change (another company, mode or currency); a scroll by the reader stays
// until then. The columns keep the oldest first order. It is also bounded in height (U16): at most what the page's
// scrolling part shows (`--main-h`, ui/App.tsx) less the room of a card's head, so the period row, sticky at its top
// (ui/MetricTable.tsx), stays in view while the rows scroll; in the big view of ⤢ (outside that part) the window's height
import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';
import { endScrollLeft } from '../app/scroll-end';

/** the tallest a table box gets: the scrolling part less a card's head and padding (7 rem), never under 16 rem */
export const BOX_MAX = 'max(16rem, calc(var(--main-h, 100dvh) - 7rem))';

export function TableBox({ columns, className, children }: { columns: string; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // before the paint, so the first frame already shows the newest periods
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = endScrollLeft(el.scrollWidth, el.clientWidth);
  }, [columns]);
  return (
    <div ref={box} className={`overflow-auto ${className ?? ''}`} style={{ maxHeight: BOX_MAX }} data-table-box>
      {children}
    </div>
  );
}
