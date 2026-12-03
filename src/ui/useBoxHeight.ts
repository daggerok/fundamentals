/// <reference lib="esnext" />
// Puts the height of a box into a CSS variable of its own (`--box-h` by default), measured again whenever the box
// changes size (a window resize, the phone navbar folding open). The page's scrolling part carries it, so a statement
// table inside can be at most as tall as what is in view and keep its period row at the top (ui/TableBox.tsx, U16).
// fundamentals' own, in the shape of ui/useScrollbarRoom.ts
import { useEffect, type RefObject } from 'react';

export function useBoxHeight(box: RefObject<HTMLElement | null>, name = '--box-h'): void {
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = (): void => { el.style.setProperty(name, `${el.clientHeight}px`); };
    measure();
    const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    seen?.observe(el);
    window.addEventListener('resize', measure);
    return () => { seen?.disconnect(); window.removeEventListener('resize', measure); el.style.removeProperty(name); };
  }, [box, name]);
}
