/// <reference lib="esnext" />
// The embed mode (app/embed.ts): only the company and its sections, for a frame in another app (the Overview tab of the
// Stocks ticker page). No navbar, panels, footer or anything that changes the saved choices: the company comes from the
// published cache only (never a proxy), the theme and the language of the address were set for this page only before
// it drew (src/index.html, main.tsx), ⤢ is hidden (index.css html.embed; its big view stores a chart's own period). The
// page around it learns the height of the content and where each section starts on every change and, once, when the
// company has no data, so it sizes the frame, the frame never scrolls and its tabs follow the scroll; in a frame it also
// passes on the wheel and the touch over it (the pull past the top of that page); `head=0` leaves the
// company header out; above the sections the period and view switches of the full page (ui/PeriodViewSwitches.tsx, owner
// 2026-12-09), the choice kept under the embed's own key (app/embed-prefs.ts), the address its default
// the switches are drawn by the page around the frame when it says so (app/embed-switches.ts: this page tells it the state,
// it sends the clicks back), then this page's own row is gone
// shape of Stocks' embed mode (investments/Stocks src/main.tsx EMBED, accounts' Fundamentals window); fundamentals' own
import * as React from 'react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { lang as langStore, t } from '../app/i18n';
import { heightPoster, missingMessage, pullPoster, sectionsPoster, type Embed } from '../app/embed';
import { applySet, hostAllowed, readHostWord, switchesMessage, switchesPoster } from '../app/embed-switches';
import { addressChoice, loadEmbedChoice, saveEmbedChoice, type EmbedChoice } from '../app/embed-prefs';
import { PERIODS, lineOf, modeOf, periodOff, shownPeriod, type Period, type PeriodScope } from '../app/period';
import { chartPeriods, type View } from '../app/prefs';
import { loadStaticFacts, type Company } from '../app/sec-client';
import type { CellTipApi } from './CellTipHost';
import { Dashboard } from './Dashboard';
import { ErrorBoundary } from './ErrorBoundary';
import { EmbedLoading } from './EmbedLoading';
import { periodLetter, periodName, periodOffText, periodWord } from './PeriodPills';
import { PeriodViewSwitches } from './PeriodViewSwitches';
import { useCompanyModel } from './useCompanyModel';
import { useStore } from './useStore';

/** where the messages go: the page around the frame (the page itself outside a frame) */
const parentWindow = (): Window => {
  try {
    return window.parent ?? window;
  } catch {
    return window;
  }
};

/** the browser's localStorage, or none in a blocked window */
const storage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export function EmbedApp({ embed }: { embed: Embed }) {
  const lang = useStore(langStore);
  const { ticker } = embed;
  const [choice, setChoice] = useState<EmbedChoice>(() => loadEmbedChoice(storage(), addressChoice(embed)));
  const { view } = choice;
  // true: the page around the frame draws the switches (it said so, app/embed-switches.ts), this page hides its own row
  const [hosted, setHosted] = useState(false);
  // the period as the page's mode: Quarters and TTM are both the quarterly columns, the line of the charts follows below
  const chosen = modeOf(choice.period);
  const [loaded, setLoaded] = useState<{ facts: any; company: Company } | null>(null);
  const [missing, setMissing] = useState(false);
  const { mode, processed, pd, procIn, fye, filing, interim, quarterly, verdictFor, newest } = useCompanyModel(loaded?.facts ?? null, chosen, false, loaded?.company.ticker, loaded?.company.sic);
  const facts = useRef({ interim, quarterly });
  facts.current = { interim, quarterly };
  // the quarterly charts draw the line of the choice (Quarters or TTM); in memory only, the full page's prefs stay as they are
  useLayoutEffect(() => {
    chartPeriods.set({ line: lineOf(choice.period, chartPeriods.get().line), overrides: {} });
  }, [choice.period]);
  const scope: PeriodScope = { interim, quarterly, table: view === 'T' };
  // the option marked now (a TTM that does not apply shows Quarters)
  const shown = shownPeriod(mode === 'Y' ? 'Y' : choice.period === 'Y' ? 'Q' : choice.period, scope);
  const choose = (next: Partial<EmbedChoice>) => {
    const now = { ...choice, ...next };
    setChoice(now);
    saveEmbedChoice(storage(), now);
  };
  const tipApi = useRef<CellTipApi>(null);
  const root = useRef<HTMLDivElement>(null);
  const post = useMemo(() => heightPoster(ticker, parentWindow()), [ticker]);
  const postTops = useMemo(() => sectionsPoster(ticker, parentWindow()), [ticker]);
  const postSwitches = useMemo(() => switchesPoster(parentWindow()), [ticker]);

  // the published file of the company, nothing else: a missing file, a failed load or facts without a usable taxonomy
  // all answer missing
  useEffect(() => {
    if (!ticker) {
      setMissing(true);
      return undefined;
    }
    let live = true;
    void loadStaticFacts(ticker).then((file) => {
      if (!live) return;
      if (file) setLoaded(file);
      else setMissing(true);
    });
    return () => {
      live = false;
    };
  }, [ticker]);

  // facts that could not be processed are no data either
  const failed = missing || !!processed?.error;
  const told = useRef(false);
  useEffect(() => {
    if (!failed || told.current) return;
    told.current = true;
    parentWindow().postMessage(missingMessage(ticker), '*');
  }, [failed, ticker]);

  useEffect(() => {
    if (loaded?.company.ticker) document.title = `${loaded.company.ticker} - fundamentals`;
  }, [loaded]);

  // in a frame only: the wheel and the touch over this page, for the pull past the top of the page around it (app/embed.ts pullPoster)
  useEffect(() => {
    const parent = parentWindow();
    if (parent === window) return undefined;
    const pull = pullPoster(ticker, parent, (run) => { requestAnimationFrame(run); });
    const y = (e: TouchEvent) => (e.touches[0] ?? e.changedTouches[0])?.clientY ?? Number.NaN;
    const onWheel = (e: WheelEvent) => { if (!e.ctrlKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) pull.wheel(e.deltaY); };
    const onStart = (e: TouchEvent) => pull.touch('start', y(e));
    const onMove = (e: TouchEvent) => pull.touch('move', y(e));
    const onEnd = (e: TouchEvent) => pull.touch('end', y(e));
    const onCancel = () => pull.touch('cancel', 0);
    const opts = { passive: true } as const;
    window.addEventListener('wheel', onWheel, opts);
    window.addEventListener('touchstart', onStart, opts);
    window.addEventListener('touchmove', onMove, opts);
    window.addEventListener('touchend', onEnd, opts);
    window.addEventListener('touchcancel', onCancel, opts);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onCancel);
    };
  }, [ticker]);

  // the full height of the content, on every change of its size (fonts, charts, a narrower frame) and of what is drawn
  const ready = !!(loaded && pd);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || failed) return undefined;
    // with the height, where each statement section starts (its card's data-card "section.<key>"), for the tabs of the
    // page around it that follow the scroll
    const measure = () => {
      const box = el.getBoundingClientRect();
      post(box.height);
      const tops: Record<string, number> = {};
      el.querySelectorAll<HTMLElement>('[data-card^="section."]').forEach((card) => { tops[card.dataset.card!.slice(8)] = card.getBoundingClientRect().top - box.top; });
      postTops(tops);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [post, failed, ready]);

  // the state of the switches, for the page around the frame to draw (once per change)
  useEffect(() => {
    if (!ready || failed) return;
    postSwitches(switchesMessage(ticker, {
      period: shown, view, hosted,
      periods: PERIODS.map((p) => { const off = periodOff(p, scope); return { id: p, label: periodWord(p), short: periodLetter(p), name: periodName(p), off: off ? periodOffText(off) : null }; }),
      views: [{ id: 'C', label: t('Charts'), name: t('Show charts') }, { id: 'T', label: t('Table'), name: t('Show the table') }],
      labels: { period: t('Period'), view: t('Charts / table') },
    }));
  }, [ready, failed, shown, view, interim, quarterly, hosted, lang, ticker]);

  // in a frame only: the words of the page around it, who draws the switches and its clicks
  useEffect(() => {
    const parent = parentWindow();
    if (parent === window) return undefined;
    const onWord = (e: MessageEvent) => {
      if (e.source !== parent || !hostAllowed(e.origin, window.location.origin)) return;
      const w = readHostWord(e.data, ticker);
      if (!w) return;
      if (w.kind === 'claim') { setHosted(w.on); return; }
      setChoice((now) => {
        const next = applySet(now, w, (p, v) => periodOff(p, { ...facts.current, table: v === 'T' }));
        if (next.period !== now.period || next.view !== now.view) saveEmbedChoice(storage(), next);
        return next;
      });
    };
    window.addEventListener('message', onWord);
    return () => window.removeEventListener('message', onWord);
  }, [ticker]);

  if (failed) return null;
  return (
    <div ref={root} className="flex flex-col gap-4 lg:gap-6" data-embed={ready ? 'ready' : 'loading'} data-switches-hosted={hosted ? 'on' : undefined}>
      {loaded && pd ? (
        <>
        {!hosted && <PeriodViewSwitches period={shown} onPeriod={(period: Period) => choose({ period })} offOf={(p) => periodOff(p, scope)} view={view} onView={(v: View) => choose({ view: v })} />}
        <ErrorBoundary resetKey={`${loaded.company.ticker}|${mode}|${view}`} onFail={(on) => on && setMissing(true)} fallback={null}>
          <Dashboard newest={newest} company={loaded.company} pd={pd} fiscalYearEnd={fye ?? null} newestFiling={filing ?? null} mode={mode} view={view} interim={interim} quarterly={quarterly} procIn={procIn} verdictFor={verdictFor} lang={lang} dim={false} busy={false} tipApi={tipApi} header={embed.header} />
        </ErrorBoundary>
        </>
      ) : (
        <EmbedLoading />
      )}
    </div>
  );
}
