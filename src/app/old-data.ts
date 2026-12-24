/// <reference lib="esnext" />
// A company that stopped filing keeps its marks and verdicts, worked out of its last periods: the page says so
// (ui/OldDataNotice.tsx). 18 months: a foreign filer with a yearly 20-F is rightly up to 16 months behind

export const OLD_DATA_DAYS = 548;

/** the end of the newest period when it is too old to speak of today, else null */
export function oldDataEnd(newest: string | undefined, now: Date): string | null {
  if (!newest) return null;
  return (now.getTime() - Date.parse(newest)) / 86_400_000 > OLD_DATA_DAYS ? newest : null;
}
