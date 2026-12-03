/// <reference lib="esnext" />
// The ticker search of the navbar (moved out of main.tsx, UI review U34, U35): the field, its suggestions and the load
// button. What is typed is this component's own state, so a keystroke draws neither the App nor the dashboard; the App
// hears only `onSearch`. The field shows the App's ticker again whenever that changes (a search, the restored company)
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../app/i18n';
import { stepIndex, suggestions } from '../app/suggest';
import { BRAND } from './brand';

type Suggestion = { ticker: string; title: string };

export function TickerSearch({ ticker, tickers, loading, onSearch }: {
  /** the symbol of the App: the last search or the restored company */
  ticker: string;
  /** the SEC ticker list, null until it arrived (the field waits for it) */
  tickers: unknown;
  loading: boolean;
  onSearch: (sym: string) => void;
}) {
  const [draft, setDraft] = useState(ticker);
  useEffect(() => setDraft(ticker), [ticker]);
  const [sug, setSug] = useState<Suggestion[]>([]);
  const [showSug, setShowSug] = useState(false);
  const [selIdx, setSelIdx] = useState(-1);
  const iRef = useRef<HTMLInputElement>(null);
  const loadBtnRef = useRef<HTMLButtonElement>(null);
  const sRef = useRef<HTMLDivElement>(null);

  // after the ticker list arrived: a field that holds a symbol gives the focus to the load button, so Enter loads it
  useEffect(() => {
    if (!tickers) return;
    if (draft.trim() && document.activeElement === document.body) loadBtnRef.current?.focus();
  }, [tickers, draft]);

  // on open: the load button when the field holds a symbol, else the field for typing
  useEffect(() => {
    // wait until proxies/tickers init settles a tick
    const id = window.setTimeout(() => {
      if (draft.trim()) loadBtnRef.current?.focus();
      else iRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(id);
    // only on first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a press outside the field and its list closes the list
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (showSug && sRef.current && !sRef.current.contains(e.target as Node) && iRef.current && !iRef.current.contains(e.target as Node)) setShowSug(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [showSug]);

  const search = (sym: string) => {
    setShowSug(false);
    onSearch(sym);
  };
  const hIC = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setDraft(v);
    setSelIdx(-1);
    if (!tickers || !v.trim()) {
      setSug([]);
      setShowSug(false);
      return;
    }
    const list = suggestions(tickers as Parameters<typeof suggestions>[0], v) as Suggestion[];
    setSug(list);
    setShowSug(list.length > 0);
  };
  const hIF = () => {
    if (sug.length) setShowSug(true);
    // Select whole ticker so typing replaces it
    requestAnimationFrame(() => {
      try {
        iRef.current?.select();
      } catch {}
    });
  };
  const selS = (tk: string) => {
    setDraft(tk);
    setSug([]);
    search(tk);
  };
  const hKD = (e: React.KeyboardEvent) => {
    if (!showSug || !sug.length) {
      if (e.key === 'Enter') search(draft);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelIdx((i) => stepIndex(i, 'ArrowDown', sug.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelIdx((i) => stepIndex(i, 'ArrowUp', sug.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selIdx >= 0) selS(sug[selIdx]!.ticker);
      else search(draft);
    } else if (e.key === 'Escape') setShowSug(false);
  };

  return (
    <div className="flex min-w-0 flex-1 basis-full items-center gap-1.5 sm:basis-56">
      <div className="flex-1 min-w-0 relative" title={t('Search ticker')}>
        <input
          ref={iRef}
          type="text"
          value={draft}
          onChange={hIC}
          onFocus={hIF}
          onClick={(e) => {
            // Select all on click so a new symbol can be typed immediately
            (e.target as HTMLInputElement).select();
          }}
          onKeyDown={hKD}
          placeholder={t('Ticker or company name…')}
          title={t('Search ticker')}
          aria-label={t('Search ticker')}
          className={`w-full bg-slate-50 border-slate-300 dark:bg-slate-800 dark:border-slate-700 ${BRAND.text} border rounded-lg px-3 py-2 font-mono font-bold text-sm focus:outline-none ${BRAND.focusBorder} transition-colors uppercase`}
          disabled={!tickers}
        />
        {showSug && sug.length > 0 && (
          <div ref={sRef} className="absolute top-full left-0 right-0 mt-1 bg-white border-slate-200 shadow-lg dark:bg-slate-800 dark:border-slate-700 dark:shadow-none border rounded-lg overflow-hidden z-50 max-w-xl">
            {sug.map((s, i) => (
              <button
                key={s.ticker}
                type="button"
                onClick={() => selS(s.ticker)}
                onMouseEnter={() => setSelIdx(i)}
                className={`w-full text-left px-3 py-2 flex items-center gap-3 transition-colors ${
                  i === selIdx ? 'bg-slate-100 dark:bg-slate-700' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                }`}
              >
                <span className={`font-mono font-bold text-sm w-14 flex-shrink-0 ${BRAND.text}`}>{s.ticker}</span>
                <span className="text-xs truncate text-slate-600 dark:text-slate-300">{s.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        ref={loadBtnRef}
        type="button"
        onClick={() => {
          iRef.current?.blur();
          search(draft);
        }}
        disabled={loading || !tickers}
        title={t('Load company data')}
        aria-label={t('Load company data')}
        className={`flex-shrink-0 flex items-center ${BRAND.btn} font-bold px-3 sm:px-4 py-2 rounded-lg text-sm transition-all active:scale-95 disabled:opacity-40`}
      >
        {loading ? (
          <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
        ) : (
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
        )}
      </button>
    </div>
  );
}
