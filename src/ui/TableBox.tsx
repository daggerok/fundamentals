/// <reference lib="esnext" />
// The sideways scrolling box of a statement table. It opens at its right end, where the newest periods are (UI review
// U15), and goes there again when its columns change (another company, mode or currency); a scroll by the reader stays
// until then. The columns keep the oldest first order
import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';
import { endScrollLeft } from '../app/scroll-end';

export function TableBox({ columns, className, children }: { columns: string; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // before the paint, so the first frame already shows the newest periods
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollLeft = endScrollLeft(el.scrollWidth, el.clientWidth);
  }, [columns]);
  return (
    <div ref={box} className={`overflow-x-auto ${className ?? ''}`} data-table-box>
      {children}
    </div>
  );
}
