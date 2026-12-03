/// <reference lib="esnext" />
// The companies of Compare mode, loaded once each (app/compare-load.ts) and processed for the period mode and the
// currency choice (app/process.ts, the same proc as the dashboard). A company keeps its facts while it stays in the
// list; another data source starts over. A failure stays on its company's chip
import { useEffect, useMemo, useRef, useState } from 'react';
import { attempt } from '../app/attempt';
import { CompareLoadError, type CompareFailure, type CompareLoaded } from '../app/compare-load';
import type { Mode } from '../app/prefs';
import { proc, type Processed } from '../app/process';
import type { Company } from '../app/sec-client';
import { normalizeFacts } from '../data-utils';

export type CompareEntry =
  | { sym: string; state: 'loading' }
  | { sym: string; state: 'error'; error: CompareFailure | 'draw' }
  | { sym: string; state: 'ok'; company: Company; pd: Processed };

type Got = { loaded: CompareLoaded } | { error: CompareFailure };

export function useCompareData(list: readonly string[], mode: Mode, preferUsd: boolean, source: string, load: (sym: string) => Promise<CompareLoaded>): CompareEntry[] {
  const [got, setGot] = useState<Record<string, Got>>({});
  const asked = useRef(new Set<string>());
  const loadRef = useRef(load);
  loadRef.current = load;
  // another data source: everything is asked again
  useEffect(() => {
    asked.current = new Set();
    setGot({});
  }, [source]);
  useEffect(() => {
    list.forEach((sym) => {
      if (asked.current.has(sym)) return;
      asked.current.add(sym);
      loadRef.current(sym)
        .then((loaded) => setGot((g) => ({ ...g, [sym]: { loaded } })))
        .catch((e: unknown) => setGot((g) => ({ ...g, [sym]: { error: e instanceof CompareLoadError ? e.kind : 'proxy-down' } })));
    });
    // a company taken out is asked again when it comes back
    asked.current.forEach((sym) => { if (!list.includes(sym)) asked.current.delete(sym); });
  }, [list, source]);
  // processed once per company, mode and currency choice
  const processed = useMemo(() => {
    const out: Record<string, { pd: Processed | null; company: Company }> = {};
    Object.keys(got).forEach((sym) => {
      const g = got[sym]!;
      if ('loaded' in g) out[sym] = { pd: attempt(() => proc(normalizeFacts(g.loaded.facts), mode, preferUsd, sym, g.loaded.company.sic)).value ?? null, company: g.loaded.company };
    });
    return out;
  }, [got, mode, preferUsd]);
  return useMemo(() => list.map((sym): CompareEntry => {
    const g = got[sym];
    if (!g) return { sym, state: 'loading' };
    if ('error' in g) return { sym, state: 'error', error: g.error };
    const p = processed[sym];
    if (!p?.pd) return { sym, state: 'error', error: 'draw' };
    return { sym, state: 'ok', company: p.company, pd: p.pd };
  }), [list, got, processed]);
}
