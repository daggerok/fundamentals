/// <reference lib="esnext" />
// The rules of a panel that slides down over the page (ui/SlidePanel.tsx, pattern slide-down-panels, overlay form)
// copied from accounts src/viewer/app/overlay.ts, pattern slide-down-panels; without pressCloses: here only ⚙️ or ⌘, ✕
// and Escape close a panel, never a press on the page (owner 2026-12-03)

/**
 * The most a panel may be tall: from its top down to the footer strip (at least the bottom gutter, so it never touches
 * the window's edge), never less than `least` (a short window still shows a few lines and scrolls them)
 */
export function panelRoom(top: number, view: number, foot: number, gutter = 16, least = 160): number {
  return Math.max(least, Math.floor(view - top - Math.max(foot, gutter)));
}
