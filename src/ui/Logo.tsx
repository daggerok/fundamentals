/// <reference lib="esnext" />
// "Fundamentals" as a wordmark in bold italic, in the brand colour, the way the sibling apps show their name (UI review
// U31). Drawn as text, no image file
// copied from accounts src/viewer/ui/Logo.tsx, pattern navbar
import * as React from 'react';

export function Logo() {
  return (
    <span className="flex select-none items-baseline gap-2 text-[1.65rem] font-extrabold italic leading-none tracking-tight" style={{ color: 'var(--brand)' }}>
      Fundamentals
    </span>
  );
}
