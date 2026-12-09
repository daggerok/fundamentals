/// <reference lib="esnext" />
// The period and the view of the embed mode's own switches (owner 2026-12-09: "lets have switcher like on original
// fundamental site"): remembered per browser under their own key, never in the full page's `fundamentals.prefs`, so a
// choice in a frame of another app does not change the full site. The address (`p`, `v` of app/embed.ts) is the default
// until something is saved. Every key starts with the app's name: daggerok.github.io is one origin for all the owner's
// apps (rules/shared-origin-storage.md); nothing here ever clears storage
import { isPeriod, periodOf, type Period } from './period';
import type { Embed } from './embed';
import type { View } from './prefs';
import { DEFAULT_Q_LINE } from './quarters';

export const EMBED_PREFS_KEY = 'fundamentals.embed';

export type EmbedChoice = { period: Period; view: View };

type Read = Pick<Storage, 'getItem'>;
type Write = Pick<Storage, 'setItem'>;

/** what the address asks for: its mode as a period (Quarters draw the TTM line, as the full page does by default) and its view */
export const addressChoice = (embed: Pick<Embed, 'mode' | 'view'>): EmbedChoice => ({ period: periodOf(embed.mode, DEFAULT_Q_LINE), view: embed.view });

/** the saved choice, field by field over `base`: a missing or junk field keeps the address's value */
export function loadEmbedChoice(storage: Read | undefined, base: EmbedChoice): EmbedChoice {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(EMBED_PREFS_KEY) || '{}');
    const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    return { period: isPeriod(p.period) ? p.period : base.period, view: p.view === 'T' || p.view === 'C' ? p.view : base.view };
  } catch {
    return base;
  }
}

export function saveEmbedChoice(storage: Write | undefined, choice: EmbedChoice): void {
  try {
    storage?.setItem(EMBED_PREFS_KEY, JSON.stringify(choice));
  } catch {
    // private window or a full storage: the choice lives until reload
  }
}
