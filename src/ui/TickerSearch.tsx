/// <reference lib="esnext" />
// The ticker search of the navbar (moved out of main.tsx, UI review U34, U35): the field, its suggestions and the load
// button. What is typed is this component's own state, so a keystroke draws neither the App nor the dashboard; the App
// hears only `onSearch`. The field shows the App's ticker again whenever that changes (a search, the restored company).
// The field and its list are the ARIA combobox pattern (UI review U25): role combobox with aria-expanded, aria-controls
// and aria-activedescendant, the list a listbox of options. The same field adds a company in Compare mode
// (ui/CompareView.tsx): its own ids, no focus on mount, an Add button, empty again after a pick
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../app/i18n';
import { stepIndex, suggestions } from '../app/suggest';
import { BRAND } from './brand';

type Suggestion = { ticker: string; title: string };

export function TickerSearch({ ticker, tickers, loading, onSearch, idPrefix = 'ticker', focusOnMount = true, action, fieldLabel, clearAfter = false, className = 'sm:basis-56' }: {
  /** the symbol of the App: the last search or the restored company */
  ticker: string;
  /** the SEC ticker list, null until it arrived (the field waits for it) */
  tickers: unknown;
  loading: boolean;
  onSearch: (sym: string) => void;
  /** the ids of the field, its list and options (`ticker-search`, `ticker-suggestions`): one prefix per field on the page */
  idPrefix?: string;
  /** the navbar field takes the focus when the page opens; a second field does not */
  focusOnMount?: boolean;
  /** a word on the button instead of the magnifier, and its name (Add) */
  action?: string;
  /** the name of the field when it is not the navbar search (Company to add) */
  fieldLabel?: string;
  /** the field is empty again after a search (Compare mode adds one company after another) */
  clearAfter?: boolean;
  /** the width of the field and its button in their row */
  className?: string;
}) {
  const LIST_ID = `${idPrefix}-suggestions`;
  const optionId = (i: number): string => `${idPrefix}-option-${i}`;
  const [draft, setDraft] = useState(ticker);
  useEffect(() => setDraft(ticker), [ticker]);
  const [sug, setSug] = useState<Suggestion[]>([]);
  const [showSug, setShowSug] = useState(false);
  const [selIdx, setSelIdx] = useState(-1);
  const iRef = useRef<HTMLInputElement>(null);
  const loadBtnRef = useRef<HTMLButtonElement>(null);

  // after the ticker list arrived: a field that holds a symbol gives the focus to the load button, so Enter loads it
  useEffect(() => {
    if (!tickers || !focusOnMount) return;
    if (draft.trim() && document.activeElement === document.body) loadBtnRef.current?.focus();
  }, [tickers, draft, focusOnMount]);

  // on open: the load button when the field holds a symbol, else the field for typing
  useEffect(() => {
    // wait until proxies/tickers init settles a tick
    if (!focusOnMount) return undefined;
    const id = window.setTimeout(() => {
      // someone already went to another control: the focus stays there
      if (document.activeElement !== document.body) return;
      if (draft.trim()) loadBtnRef.current?.focus();
      else iRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(id);
    // only on first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = showSug && sug.length > 0;
  const search = (sym: string) => {
    setShowSug(false);
    onSearch(sym);
    if (clearAfter) setDraft('');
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
  // the focus alone does not open the list (typing or Down does, the combobox pattern): a window that loses and gets
  // back the focus (Chrome did on Escape) must not open what Escape just closed
  const hIF = () => {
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
  // the keys of an ARIA combobox (UI review U25): the focus stays in the field, the arrows move the active option
  // (aria-activedescendant), Enter loads it or what was typed, Escape closes the list and goes no further (an open
  // panel stays open), Down opens a closed list again
  const hKD = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter') search(draft);
      else if (e.key === 'ArrowDown' && sug.length) {
        e.preventDefault();
        setShowSug(true);
        setSelIdx(0);
      }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const key = e.key;
      setSelIdx((i) => stepIndex(i, key, sug.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selIdx >= 0) selS(sug[selIdx]!.ticker);
      else search(draft);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      setShowSug(false);
      setSelIdx(-1);
    }
  };

  return (
    <div className={`flex min-w-0 flex-1 basis-full items-center gap-1.5 ${className}`}>
      <div className="flex-1 min-w-0 relative" title={t('Search ticker')}>
        <input
          ref={iRef}
          id={`${idPrefix}-search`}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={LIST_ID}
          aria-activedescendant={open && selIdx >= 0 ? optionId(selIdx) : undefined}
          value={draft}
          onChange={hIC}
          onFocus={hIF}
          // the list closes when the focus leaves the field (Tab, a press elsewhere); a press on an option keeps the focus
          onBlur={() => setShowSug(false)}
          onClick={(e) => {
            // Select all on click so a new symbol can be typed immediately
            (e.target as HTMLInputElement).select();
          }}
          onKeyDown={hKD}
          placeholder={t('Ticker or company name…')}
          title={fieldLabel ?? t('Search ticker')}
          aria-label={fieldLabel ?? t('Search ticker')}
          autoComplete="off"
          spellCheck={false}
          className={`w-full bg-slate-50 border-slate-300 dark:bg-slate-800 dark:border-slate-700 ${BRAND.text} border rounded-lg px-3 py-2 font-mono font-bold text-sm ${BRAND.focusBorder} transition-colors uppercase`}
          disabled={!tickers}
        />
        {/* the suggestions: a listbox the field controls, always in the page (aria-controls points at it), hidden while closed */}
        <ul
          id={LIST_ID}
          role="listbox"
          aria-label={t('Companies found')}
          hidden={!open}
          // a press on the list keeps the focus in the field, so the field does not close it before the click lands
          onMouseDown={(e) => e.preventDefault()}
          className="absolute top-full left-0 right-0 mt-1 bg-white border-slate-200 shadow-lg dark:bg-slate-800 dark:border-slate-700 dark:shadow-none border rounded-lg overflow-hidden z-50 max-w-xl m-0 p-0 list-none"
        >
          {open &&
            sug.map((s, i) => (
              <li
                key={s.ticker}
                id={optionId(i)}
                role="option"
                aria-selected={i === selIdx}
                onClick={() => selS(s.ticker)}
                onMouseEnter={() => setSelIdx(i)}
                className={`w-full text-left px-3 py-2 flex items-center gap-3 cursor-pointer transition-colors ${
                  i === selIdx ? 'bg-slate-100 dark:bg-slate-700' : 'hover:bg-slate-50 dark:hover:bg-slate-700/50'
                }`}
              >
                <span className={`font-mono font-bold text-sm w-14 flex-shrink-0 ${BRAND.text}`}>{s.ticker}</span>
                <span className="text-xs truncate text-slate-600 dark:text-slate-300">{s.title}</span>
              </li>
            ))}
        </ul>
      </div>

      <button
        ref={loadBtnRef}
        type="button"
        onClick={() => {
          iRef.current?.blur();
          search(draft);
        }}
        disabled={loading || !tickers}
        title={action ?? t('Load company data')}
        aria-label={action ?? t('Load company data')}
        className={`flex-shrink-0 flex items-center ${BRAND.btn} font-bold px-3 sm:px-4 py-2 rounded-lg text-sm transition-all active:scale-95 disabled:opacity-40`}
      >
        {action && !loading ? (
          <span className="whitespace-nowrap">{action}</span>
        ) : loading ? (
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
