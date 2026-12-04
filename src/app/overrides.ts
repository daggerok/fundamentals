/// <reference lib="esnext" />
// A page setting with its own value per chart (owner 2026-12-03: "we should stay globally as its configured globally,
// but we may want to change it on a card view specifically for that metric ... only global change on navbar will take
// effect for all other cards"): the navbar holds the global value, the big view of a chart sets an override for that
// one id, and every change of the global value clears all the overrides. Generic and pure, so any later per-chart
// option of the big view follows the same rule (Quarters | TTM is the first: app/prefs.ts qLines)

/** the per-id values that differ from the global one */
export type Overrides<T> = Readonly<Record<string, T>>;
/** a global value with its overrides */
export type Layered<T> = Readonly<{ global: T; overrides: Overrides<T> }>;

export const layered = <T>(global: T, overrides: Overrides<T> = {}): Layered<T> => ({ global, overrides });

export const hasOverride = <T>(overrides: Overrides<T>, id: string): boolean => Object.hasOwn(overrides, id);

/** what the chart `id` uses: its override, else the global value */
export function effective<T>(global: T, overrides: Overrides<T>, id: string): T {
  return hasOverride(overrides, id) ? overrides[id]! : global;
}

/** a choice in the big view of chart `id`: its override; the same value as the global one is no override (no marker) */
export function setOverride<T>(state: Layered<T>, id: string, value: T): Layered<T> {
  const { [id]: _old, ...rest } = state.overrides;
  return layered(state.global, Object.is(value, state.global) ? rest : { ...rest, [id]: value });
}

/** a choice in the navbar: the new global value, every override cleared (also when the value is the same: a click on
 * the chosen pill puts every chart back on the navbar) */
export function setGlobal<T>(_state: Layered<T>, value: T): Layered<T> {
  return layered(value);
}

/** stored overrides cleaned entry by entry: a junk value is dropped */
export function cleanOverrides<T>(raw: unknown, ok: (v: unknown) => v is T): Overrides<T> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([id, v]) => id && ok(v))) as Overrides<T>;
}
