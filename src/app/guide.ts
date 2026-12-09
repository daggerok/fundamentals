/// <reference lib="esnext" />
// The search of the Guide (owner 2026-12-04: "similarly to Stocks or investments we must add a guide for fundamentals";
// pattern in-app-guide): a topic or a metric is shown when its words hold every word typed, in any order and case, inside
// words too. Pure rules, drawn by ui/Guide.tsx. The full screen Guide, the jump into it from a metric's name and the search
// in both languages are copied from accounts src/viewer/app/guide.ts (owner 2026-12-09: "make the same full screen Guide
// with the ⓘ jump and bilingual search in fundamentals")
import { createStore } from '../shared/store';

/** a text as the search compares it: lower case, ё read as е (Russian words found either way) */
export const fold = (s: string): string => s.toLowerCase().replace(/ё/g, 'е');

/** the words of a query, folded; an empty query has none and matches everything */
export const queryWords = (query: string): string[] => fold(query).split(/\s+/).filter(Boolean);

/** the texts hold every word of the query */
export function matches(words: readonly string[], texts: ReadonlyArray<string | undefined>): boolean {
  if (!words.length) return true;
  const hay = fold(texts.filter(Boolean).join(' '));
  return words.every((w) => hay.includes(w));
}

/** what a jump into the Guide asks: the search to type and the entry to scroll to and mark */
export interface GuideAsk { query: string; target: string }

/** the jump from a metric to its entry: the search is the name the reference shows, the target the metric's key */
export const guideAsk = (key: string, name: string): GuideAsk => ({ query: name, target: key });

/** the entry to mark: the target when the search left it in view, else none (a search typed after the jump) */
export const markTarget = (shown: readonly string[], target: string): string | null => (target && shown.indexOf(target) >= 0 ? target : null);

/**
 * The Guide's state, one for the app (ui/App.tsx opens the window with 📖, ui/Guide.tsx draws it, ui/ColumnHelp.tsx jumps
 * into it): open or not, the search, and the entry a jump asked for; `jump` counts the jumps, so the same one again scrolls again
 */
export interface GuideState { open: boolean; query: string; target: string; jump: number }
export const guideState = createStore<GuideState>({ open: false, query: '', target: '', jump: 0 });

/** open the Guide: as it was left (📖), or searched for a metric and scrolled to its entry */
export function openGuide(ask?: GuideAsk): void {
  guideState.set((s) => (ask ? { open: true, query: ask.query, target: ask.target, jump: s.jump + 1 } : { ...s, open: true, target: '' }));
}
export const closeGuide = (): void => guideState.set((s) => ({ ...s, open: false }));
export const setGuideQuery = (query: string): void => guideState.set((s) => ({ ...s, query }));
