/// <reference lib="esnext" />
// The keys of a choice of one (the period pills, the palette picker): the group is one Tab stop and the arrows move the
// choice inside it, the WAI-ARIA radio group pattern (UI review U25; accounts Pills leave every radio its own Tab stop,
// so this is fundamentals' own). Pure; ui/useRadioKeys.ts hands it the key and moves the focus

/** the option that is the group's Tab stop: the chosen one when it can be chosen, else the first one that can */
export function tabStop(count: number, chosen: number, off: (i: number) => boolean = () => false): number {
  if (chosen >= 0 && chosen < count && !off(chosen)) return chosen;
  for (let i = 0; i < count; i++) if (!off(i)) return i;
  return -1;
}

/**
 * where a key moves the choice from option `at`: ArrowRight and ArrowDown to the next one, ArrowLeft and ArrowUp to the
 * one before, both around the ends, Home and End to the first and the last; options that cannot be chosen are skipped.
 * null: the key is not a step, or there is nowhere to go
 */
export function radioStep(count: number, at: number, key: string, off: (i: number) => boolean = () => false): number | null {
  const on = Array.from({ length: count }, (_, i) => i).filter((i) => !off(i));
  if (!on.length) return null;
  if (key === 'Home') return on[0]!;
  if (key === 'End') return on[on.length - 1]!;
  const dir = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 0;
  if (!dir) return null;
  for (let step = 1; step <= count; step++) {
    const i = (((at + dir * step) % count) + count) % count;
    if (!off(i)) return i === at ? null : i;
  }
  return null;
}
