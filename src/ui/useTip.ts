/// <reference lib="esnext" />
// The open state of a themed tooltip (ui/Tip.tsx): shown after a rest, or at once; hidden by Esc, a scroll or hide(); its
// id for the anchor's aria-describedby. One hook for the metric names (ui/ColumnHelp.tsx), the verdict marks
// (ui/VerdictMark.tsx) and the stars (ui/Stars.tsx), rules/reusable-components.md
import { useEffect, useId, useRef, useState } from 'react';

export function useTip(): { shown: boolean; id: string; show: (wait?: number) => void; hide: () => void } {
  const [shown, setShown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();
  const show = (wait = 0) => { clearTimeout(timer.current); if (wait) timer.current = setTimeout(() => setShown(true), wait); else setShown(true); };
  const hide = () => { clearTimeout(timer.current); setShown(false); };
  useEffect(() => {
    if (!shown) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, true);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('scroll', hide, true); };
  }, [shown]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { shown, id, show, hide };
}
