/// <reference lib="esnext" />
// The period and view switches of the embed mode, drawn by the page around the frame when it asks (owner 2026-12-09: the
// switches live in the head of the window, before its close button). The frame owns the rules (app/period.ts) and the
// saved choice (app/embed-prefs.ts); a host only draws the last state said here and sends clicks back. Pure
import type { EmbedChoice } from './embed-prefs';
import { isPeriod, type Period, type PeriodOff } from './period';
import type { View } from './prefs';

export const SWITCHES_MESSAGE = 'fundamentals:switches';
export const HOST_MESSAGE = 'fundamentals:host';
export const SET_MESSAGE = 'fundamentals:set';

export type PeriodOption = { id: Period; label: string; short: string; name: string; off: string | null };
export type ViewOption = { id: View; label: string; name: string };
export type SwitchesState = { period: Period; view: View; periods: PeriodOption[]; views: ViewOption[]; labels: { period: string; view: string }; hosted: boolean };
export type SwitchesMessage = { type: typeof SWITCHES_MESSAGE; ticker: string } & SwitchesState;

export const switchesMessage = (ticker: string, s: SwitchesState): SwitchesMessage => ({ type: SWITCHES_MESSAGE, ticker: ticker.toUpperCase(), ...s });

/** posts each new state once (compared as JSON), to '*'; `target` as in heightPoster of app/embed.ts */
export function switchesPoster(target: { postMessage: (m: unknown, origin: string) => void }): (m: SwitchesMessage) => void {
  let last = '';
  return (m) => {
    const key = JSON.stringify(m);
    if (key === last) return;
    last = key;
    target.postMessage(m, '*');
  };
}

export type HostWord = { kind: 'claim'; on: boolean } | { kind: 'set'; period?: Period; view?: View };

/** a word of the host for `ticker` (compared in upper case); anything else is null */
export function readHostWord(data: unknown, ticker: string): HostWord | null {
  if (!data || typeof data !== 'object') return null;
  const m = data as Record<string, unknown>;
  if (typeof m.ticker !== 'string' || m.ticker.toUpperCase() !== ticker.toUpperCase()) return null;
  if (m.type === HOST_MESSAGE) {
    if (m.switches === 'host') return { kind: 'claim', on: true };
    if (m.switches === 'own') return { kind: 'claim', on: false };
    return null;
  }
  if (m.type === SET_MESSAGE) {
    const out: { kind: 'set'; period?: Period; view?: View } = { kind: 'set' };
    if (isPeriod(m.period)) out.period = m.period;
    if (m.view === 'C' || m.view === 'T') out.view = m.view;
    return out.period || out.view ? out : null;
  }
  return null;
}

/** the host may be the site itself or a local dev server on any port (Stocks core/ticker hostAllowed) */
export const hostAllowed = (origin: string, own: string): boolean => origin === own || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

/** a click of the host: the view first, then the period unless it is off in that view */
export function applySet(choice: EmbedChoice, set: { period?: Period; view?: View }, offOf: (p: Period, view: View) => PeriodOff | null): EmbedChoice {
  const view = set.view ?? choice.view;
  const period = set.period && !offOf(set.period, view) ? set.period : choice.period;
  return { period, view };
}
