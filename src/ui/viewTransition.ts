/// <reference lib="esnext" />
// A change of the whole page drawn as a short move (owner 2026-12-04: Compare "has no smooth user friendly animation"):
// the View Transitions API takes a picture of the page, applies the change at once (flushSync, so React draws it inside
// the callback) and animates from the old picture to the new one (index.css .vt-compare: the page leaves upwards and
// fades, the new one comes from below, the navbar and the footer stay, the Compare title grows out of its chip). The
// transition names are set only while it runs, through a class on <html>, so they never clash on a normal page. Without
// the API, or with reduced motion asked by the system, the change simply happens
import { flushSync } from 'react-dom';

type Doc = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } };

export function withTransition(name: string, update: () => void): void {
  const doc = typeof document === 'undefined' ? null : (document as Doc);
  const reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc?.startViewTransition || reduced) { update(); return; }
  const html = doc.documentElement;
  html.classList.add(name);
  const run = doc.startViewTransition(() => flushSync(update));
  void run.finished.finally(() => html.classList.remove(name));
}
