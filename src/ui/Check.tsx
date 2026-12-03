/// <reference lib="esnext" />
// The checkbox of the app (Prefer USD in Settings): brand coloured, and a click on it never reaches the row around it.
// The label around it is its hit area on a touch screen (index.css .hit), so a finger that misses the 14 px box by a
// little ticks it
// copied from accounts src/viewer/ui/Check.tsx, pattern pills (without the partly ticked state: no group of boxes here)
import * as React from 'react';

export function Check({ checked, label, onChange }: { checked: boolean; label: string; onChange: () => void }) {
  return (
    <label className="hit flex flex-none [--hit-x:6px] [--hit-y:9px]" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" className="size-3.5 flex-none cursor-pointer accent-[var(--brand)]" checked={checked} aria-label={label}
        onClick={(e) => e.stopPropagation()} onChange={onChange} />
    </label>
  );
}
