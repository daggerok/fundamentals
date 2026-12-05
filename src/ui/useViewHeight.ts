/// <reference lib="esnext" />
// Puts the height of what is in view between the sticky navbar and the fixed footer into a CSS variable of the page's
// main part (`--main-h`), measured again whenever the window, the navbar (the phone navbar folding open) or the footer
// changes size. A statement table inside is at most that tall and keeps its period row at the top (ui/TableBox.tsx, U16).
// The window scrolls the page (owner 2026-12-04: GoFullPage must capture the whole page), so the main part itself is as
// tall as its content and its own height says nothing about the view
import { useEffect, type RefObject } from 'react';

/** the height in view: the window less the navbar and the footer */
export const viewHeight = (windowHeight: number, navbar: number, footer: number): number => Math.max(0, Math.round(windowHeight - navbar - footer));

export function useViewHeight(box: RefObject<HTMLElement | null>, navbar: RefObject<HTMLElement | null>, footer: RefObject<HTMLElement | null>, name = '--main-h'): void {
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = (): void => {
      el.style.setProperty(name, `${viewHeight(window.innerHeight, navbar.current?.offsetHeight ?? 0, footer.current?.offsetHeight ?? 0)}px`);
    };
    measure();
    const seen = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    [navbar.current, footer.current].forEach((part) => part && seen?.observe(part));
    window.addEventListener('resize', measure);
    return () => { seen?.disconnect(); window.removeEventListener('resize', measure); el.style.removeProperty(name); };
  }, [box, navbar, footer, name]);
}
