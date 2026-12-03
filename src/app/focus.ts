/// <reference lib="esnext" />
// Keyboard rules of the app, apart from the screens that use them (rules/reusable-components.md)
// copied from accounts src/viewer/app/focus.ts, pattern no-leftover-focus (memory); keysAfter, trackKeys and trapIndex

/**
 * The focus ring shows only while the keys walk the page (owner 2026-11-28: after ⤢ and Esc "I see this selection box",
 * "I don't want to keep it"; 2026-12-02: "I dont want to see these kind of leftovers selections", "not to select any icons
 * logos or emojis after a click"): Tab, or an arrow that steps along tabs or menu items, turns it on; a press of a mouse,
 * a pen or a finger turns it off. Everything else (Esc, Enter, Space, typing) keeps what was, so ⚙️ clicked and closed
 * with Esc gives the focus back to ⚙️ without a ring, while a panel opened with Tab and Enter shows it. trackKeys marks
 * <html data-keys> and index.css draws the rings only under it
 */
export const KEYS_ATTR = 'data-keys';
const STEP_ROLES = ['tab', 'menuitem', 'option', 'radio'];
const STEP_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
export type Press = { pointer: true } | { key: string; role: string | null };
export function keysAfter(was: boolean, press: Press): boolean {
  if ('pointer' in press) return false;
  if (press.key === 'Tab') return true;
  if (STEP_KEYS.indexOf(press.key) >= 0 && press.role !== null && STEP_ROLES.indexOf(press.role) >= 0) return true;
  return was;
}
/** watch the presses on the page and keep <html data-keys> in step (keysAfter); returns what stops the watch */
export function trackKeys(doc: Document): () => void {
  let on = doc.documentElement.hasAttribute(KEYS_ATTR);
  const set = (next: boolean): void => { if (next !== on) { on = next; doc.documentElement.toggleAttribute(KEYS_ATTR, on); } };
  const down = (): void => set(keysAfter(on, { pointer: true }));
  const key = (e: KeyboardEvent): void => set(keysAfter(on, { key: e.key, role: e.target instanceof Element ? e.target.getAttribute('role') : null }));
  doc.addEventListener('pointerdown', down, true);
  doc.addEventListener('keydown', key, true);
  return () => { doc.removeEventListener('pointerdown', down, true); doc.removeEventListener('keydown', key, true); };
}

/**
 * Tab and Shift+Tab inside a modal window (ui/Zoom.tsx): from the last control to the first and back, and an outside
 * focus comes in; null = the browser's own step inside
 */
export function trapIndex(count: number, current: number, back: boolean): number | null {
  if (count <= 0) return null;
  if (current < 0) return back ? count - 1 : 0;
  if (back && current === 0) return count - 1;
  if (!back && current === count - 1) return 0;
  return null;
}
