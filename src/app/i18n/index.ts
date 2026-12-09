/// <reference lib="esnext" />
// English and Russian (pattern i18n-en-ru, UI review U32): the key IS the English text, so English needs no dictionary
// and a missing Russian line falls back to English. The language button switches, the choice is remembered under
// fundamentals.lang (the earlier sec-lang is moved once by app/migrate.ts). Placeholders: t('{sym} failed', { sym }).
// Keys must be plain literals: i18n.test.ts checks every t('...') in src
// copied from accounts src/viewer/app/i18n/index.ts (ruPlural cut: no sentence here agrees with a number)
import { createStore } from '../../shared/store';
import { LANG_KEY } from '../prefs';
import { RU } from './ru';

export type Lang = 'en' | 'ru';
export const LANG_FLAGS: Record<Lang, string> = { en: '🇺🇸', ru: '🇷🇺' };

const read = (): Lang => {
  try { return globalThis.localStorage?.getItem(LANG_KEY) === 'ru' ? 'ru' : 'en'; } catch { return 'en'; }
};

export const lang = createStore<Lang>(read());

export function setLang(next: Lang): void {
  try { globalThis.localStorage?.setItem(LANG_KEY, next); } catch { /* private window: this session only */ }
  try { document.documentElement.lang = next; } catch { /* tests */ }
  lang.set(next);
}

/** the language of this page only (embed mode, app/embed.ts: the page around it chose it), the saved choice untouched */
export function showLang(next: Lang): void {
  try { document.documentElement.lang = next; } catch { /* tests */ }
  lang.set(next);
}

/** reads the stored language again (the App mounts after app/migrate-boot moved sec-lang; tests reuse the module) */
export const reloadLang = (): void => lang.set(read());

// the language t() speaks while `withLang` runs, else the page's own
let forced: Lang | null = null;

/**
 * Words of the other language without switching the page: the Guide's search finds a metric by its English and its Russian
 * words whatever the page shows (owner 2026-12-09). Synchronous; the Russian lines are always loaded here
 */
export function withLang<T>(l: Lang, fn: () => T): T {
  const before = forced;
  forced = l;
  try { return fn(); } finally { forced = before; }
}

export function t(text: string, params?: Record<string, string | number>): string {
  let out = (forced ?? lang.get()) === 'ru' ? RU[text] ?? text : text;
  if (params) Object.keys(params).forEach((k) => { out = out.split(`{${k}}`).join(String(params[k])); });
  return out;
}
