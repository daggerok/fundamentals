/// <reference lib="esnext" />
// The room of one chart drawn big in the full screen window (ui/Zoom.tsx size wide, owner 2026-12-05 in accounts: "fix
// should make it full screen view"): the outer box takes all the height left under the window's head and is measured
// (ui/useBoxHeight.ts), the inner box gives the width (ui/useWidth.ts); before the first measure both come from the
// screen (app/chart-size.ts bigWidth, bigFallback, roomHeight). One component for every chart that opens big
// (rules/reusable-components.md): a section chart (ui/MetricChart.tsx) and a Compare chart (ui/CompareChart.tsx).
// The outer box does not clip: the hover tip of a chart stands above its drawing
// workspace pattern zoom-window
import * as React from 'react';
import { useRef } from 'react';
import { bigFallback, bigWidth, roomHeight } from '../app/chart-size';
import { useBoxHeight } from './useBoxHeight';
import { useWidth } from './useWidth';

export function BigRoom({ children }: { /** draws the chart at the size the window leaves */ children: (width: number, height: number) => React.ReactNode }) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const room = useRef<HTMLDivElement>(null);
  const roomPx = useBoxHeight(room);
  const width = Math.max(200, Math.floor(measured || bigWidth(window.innerWidth)));
  const height = roomHeight({ measured: roomPx, fallback: bigFallback(window.innerWidth, window.innerHeight) });
  return (
    <div ref={room} className="min-h-0 flex-1" data-chart-room>
      <div ref={ref} className="min-w-0" data-chart-big>
        {children(width, height)}
      </div>
    </div>
  );
}
