/// <reference lib="esnext" />
// What the status line of the page says to a screen reader (UI review U13): the ticker list or a company is loading, or
// which company is on screen once it loaded. A failure says nothing here, the red Banner is the alert (role="alert"):
// a failed load, and a company whose facts could not be processed or drawn, where the red notice stands in place of the
// dashboard (it never says "on screen" then).
// Pure; ui/StatusLine.tsx draws the words. fundamentals' own (accounts has no loading line)

export type LoadStatus =
  | { kind: 'none' }
  | { kind: 'list' }
  | { kind: 'company'; sym: string }
  | { kind: 'done'; sym: string; title: string };

export function loadStatus(s: {
  /** the ticker list is being asked for */
  listLoading: boolean;
  /** a company is being loaded */
  loading: boolean;
  /** the symbol of that search */
  ticker: string;
  /** the last load failed, or the company could not be drawn: a red notice says why */
  failed: boolean;
  /** the company on screen */
  company: { ticker?: string; title?: string } | null;
}): LoadStatus {
  if (s.loading && s.ticker) return { kind: 'company', sym: s.ticker };
  if (s.failed) return { kind: 'none' };
  if (s.listLoading && !s.company) return { kind: 'list' };
  const sym = s.company?.ticker;
  if (sym) return { kind: 'done', sym, title: s.company?.title || sym };
  return { kind: 'none' };
}
