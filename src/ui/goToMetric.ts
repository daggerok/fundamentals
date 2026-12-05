/// <reference lib="esnext" />
// From the Overview to a chart (owner 2026-12-04, Fable UI/UX): a click on a problem area or line scrolls its chart (or
// its table row) into the middle of the screen and rings it for 1.5 s (index.css .verdict-ring); the company chip goes to
// the Overview the same way. No motion when the visitor asks for less; the focus stays where it was, no ring is left
export const RING_MS = 1500;

function goTo(el: HTMLElement | null): boolean {
  if (!el) return false;
  const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  el.classList.add('verdict-ring');
  window.setTimeout(() => el.classList.remove('verdict-ring'), RING_MS);
  return true;
}

/** to the chart or the table row of `key`; false when the page does not show it */
export const goToMetric = (key: string, root: ParentNode = document): boolean => goTo(root.querySelector<HTMLElement>(`[data-metric="${key}"]`));

/** to the Overview card */
export const goToOverview = (root: ParentNode = document): boolean => goTo(root.querySelector<HTMLElement>('[data-card="overview"]'));
