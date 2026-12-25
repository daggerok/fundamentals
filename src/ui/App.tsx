/// <reference lib="esnext" />
// The app (moved out of main.tsx, UI review U34, the accounts layout): the one-screen shell with the navbar, the
// panels, the scrolling dashboard and the footer, the loading of the ticker list and of a company. The search field
// (ui/TickerSearch.tsx) and the section cards (ui/Dashboard.tsx, ui/SectionCard.tsx) draw themselves; this file holds
// the state they share
import * as React from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { lang as langStore, t } from '../app/i18n';
import { edgarUrl, isLocalHost, loadErrorKind, shouldProbeLocal, type LoadFailure } from '../app/load-error';
import { LAST, cacheGet, cacheSet } from '../app/cache';
import {
  PROXY_DATA_KEY,
  PROXY_WWW_KEY,
  applyTextScale,
  loadPrefs,
  readKey,
  saveKey,
  savePrefs,
  textScale,
  chartColourBy,
  chartPeriods,
  setPagePeriod,
  type DataSource,
  type Mode,
  type View,
} from '../app/prefs';
import { modeOf, periodOf, periodOff, shownPeriod, type Period, type PeriodScope } from '../app/period';
import { TTM_KEY } from '../app/quarters';
import {
  DATA_CANDIDATES,
  DEFAULT_DATA_PROXY,
  DEFAULT_WWW_PROXY,
  ProbeFailed,
  UNIFIED,
  WWW_CANDIDATES,
  loadStaticFacts,
  probe,
  type Company,
} from '../app/sec-client';
import { watchPageFade } from '../app/scroll-fade';
import { rowDef } from '../app/statements';
import { findTicker } from '../app/suggest';
import { isNewerCopy } from '../app/newer-copy';
import { loadStatus } from '../app/status';
import { addCompany, removeCompany } from '../app/compare';
import { loadCompareCompany } from '../app/compare-load';
import { readUrlState, writeUrlState } from '../app/url-state';
import { hasUsableFacts, normalizeFacts, staticDataUrl } from '../data-utils';
import { latestOnly } from '../request-guard';
import { Banner } from './Banner';
import { BRAND } from './brand';
import { CellTipHost, type CellTipApi } from './CellTipHost';
import { CompareView } from './CompareView';
import { Dashboard } from './Dashboard';
import { DebugBody } from './DebugPanel';
import { DrawFailed, ErrorBoundary } from './ErrorBoundary';
import { formatValue, rowUnit } from './format';
import { GuideButton, LangButton, LogButton, ThemeButton, VerdictNavButton } from './IconButtons';
import { Guide } from './Guide';
import { closeGuide, guideState, openGuide } from '../app/guide';
import { defaultArea, scorecard, starScore, type Area } from '../app/scorecard';
import { pageVerdicts } from './rows';
import { goToMetric } from './goToMetric';
import { VerdictHead } from './VerdictHead';
import { VerdictPanel } from './VerdictPanel';
import { OldDataNotice } from './OldDataNotice';
import { Logo } from './Logo';
import { BAR } from './bar';
import { MenuToggle, Slot, Traveler } from './MobileMenu';
import { PeriodViewSwitches } from './PeriodViewSwitches';
import type { CellInfo } from './ProvenanceTip';
import { ProxyHelp } from './ProxyHelp';
import { rowLabel, rowTip } from './rows';
import { SettingsBody } from './SettingsPanel';
import { SettingsResets } from './SettingsResets';
import { SlidePanel } from './SlidePanel';
import { StatusLine } from './StatusLine';
import { TickerSearch } from './TickerSearch';
import { useCompareData } from './useCompareData';
import { withTransition } from './viewTransition';
import { PHONE_QUERY, useMedia } from './useMedia';
import { useCompanyModel } from './useCompanyModel';
import { useViewHeight } from './useViewHeight';
import { GutterScrollbars } from './GutterScrollbars';
import type { Rect } from '../app/gutter-bars';
import { useStore } from './useStore';
import { useTheme } from './useTheme';
import { derivedText, loadErrorText, notMeaningfulText } from './words';

/** the browser's localStorage, or none in a blocked or private window */
const storage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

const REPO_URL = 'https://github.com/daggerok/fundamentals';
/** the page title without a company (index.html) */
const TITLE = 'SEC EDGAR Financial Dashboard';
/** no companies compared: one array, so the compare hook sees the same list every render */
const NO_COMPARE: string[] = [];

export function App() {
  // the saved choices (app/prefs.ts), read once per mount; the theme, palette, language and proxy URLs have their own keys
  const prefs = useMemo(() => loadPrefs(storage(), window.location), []);
  // the address before the saved choices (U6, app/url-state.ts): a link opens its company, period and view
  const fromUrl = useMemo(() => readUrlState(window.location.search), []);
  /** the company of the address, loaded once the start settled, unless the cache brings the same one back */
  const urlPending = useRef<string | null>(fromUrl.ticker ?? null);

  // the language (app/i18n): t() reads it, this read re-renders the tree on a switch; the theme, palette, language and
  // proxy URLs are stored when the visitor picks them, never on start, so a default that changes later reaches everyone
  // who never picked one
  const lang = useStore(langStore);
  const [ticker, setTicker] = useState(fromUrl.ticker || prefs.ticker || 'AAPL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LoadFailure | null>(null);
  /** the symbol of the search that failed last: Retry asks for it again (U9) */
  const [failed, setFailed] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  // The open panel (one at a time, like accounts): session UI only, closed after a reload
  const [panel, setPanel] = useState<'settings' | 'debug' | 'verdict' | null>(null);
  const togglePanel = (which: 'settings' | 'debug' | 'verdict') => setPanel((open) => (open === which ? null : which));
  // the Guide: a modal window over everything (ui/Guide.tsx), not one of the panels
  const { open: guideOpen } = useStore(guideState);
  // the phone toolbar: its buttons fold under ☰ (ui/MobileMenu.tsx), the theme button travels between two slots
  const phone = useMedia(PHONE_QUERY);
  const [menuOpen, setMenuOpen] = useState(false);
  const themeHome = useRef<HTMLSpanElement>(null);
  const themeAway = useRef<HTMLSpanElement>(null);
  const [company, setCompany] = useState<any>(null);
  /** the last company comes back from IndexedDB after the first paint (app/cache.ts); the empty text waits for it */
  const [restoring, setRestoring] = useState(true);
  /** the company restored from the cache: a search finds its CIK even before the ticker list arrives */
  const restored = useRef<Company | null>(null);
  /** the company on screen was just read from the cache: it is not written back */
  const fromCache = useRef(false);
  const [tickers, setTickers] = useState<any>(null);
  const [tkL, setTkL] = useState(false);
  /** the first ask for the ticker list is over, whether it worked or not */
  const [listTried, setListTried] = useState(false);
  const [wwwOk, setWwwOk] = useState(false);
  const [dataOk, setDataOk] = useState(false);
  // Configured proxy bases (editable in Settings; persisted)
  const [wwwProxyUrl, setWwwProxyState] = useState(() => readKey(storage(), PROXY_WWW_KEY) || DEFAULT_WWW_PROXY);
  const [dataProxyUrl, setDataProxyState] = useState(() => readKey(storage(), PROXY_DATA_KEY) || DEFAULT_DATA_PROXY);
  const setWwwProxyUrl = (url: string) => {
    saveKey(storage(), PROXY_WWW_KEY, url);
    setWwwProxyState(url);
  };
  const setDataProxyUrl = (url: string) => {
    saveKey(storage(), PROXY_DATA_KEY, url);
    setDataProxyState(url);
  };
  /** the visitor set a proxy URL of their own: a hosted page in CACHE mode may then ask it too (U10) */
  const proxyUrlSet = wwwProxyUrl !== DEFAULT_WWW_PROXY || dataProxyUrl !== DEFAULT_DATA_PROXY;
  /** only a local host can run the proxies, so only there the proxy command is shown */
  const local = isLocalHost(window.location.hostname);
  // Last successfully probed bases (may equal configured, or a fallback candidate)
  const [wwwBase, setWwwBase] = useState<string | null>(null);
  const [dataBase, setDataBase] = useState<string | null>(null);
  // the mode chosen in the switch; the page draws `mode` of the company model below, Annual when the company has not got the chosen one
  const [chosenMode, setMode] = useState<Mode>(fromUrl.mode ?? prefs.mode);
  const [dataSource, setDataSource] = useState<DataSource>(prefs.dataSource);
  const [preferUsd, setPreferUsd] = useState<boolean>(prefs.preferUsd);
  const [view, setView] = useState<View>(fromUrl.view ?? prefs.view);
  /** Compare mode (U24): the companies side by side in place of the dashboard, null when off; the address keeps them */
  const [compare, setCompare] = useState<string[] | null>(fromUrl.compare?.length ? fromUrl.compare : null);
  // light, dark or system (ui/useTheme.ts): the class on <html> is set by the boot script before the first paint and
  // kept in step by the hook; the page colours are the classes of <body> (index.html)
  const theme = useTheme();
  const [factsCache, setFactsCache] = useState<any>(null);
  // the text size has its own store (app/prefs.ts textScale) and lives in CSS as --scale: a step in Settings draws no
  // card again (UI review U27, U35); seeded from the saved prefs before the first paint
  useLayoutEffect(() => {
    textScale.set(prefs.scale);
    applyTextScale(prefs.scale);
    chartPeriods.set({ line: prefs.qLine, overrides: prefs.periodOverrides });
    chartColourBy.set(prefs.colourBy);
  }, [prefs]);
  // the page's main part and the height in view between the navbar and the footer, for the tables inside: at most that
  // tall, so their period row stays in view (U16, ui/TableBox.tsx)
  const scrollBox = useRef<HTMLElement>(null);
  const navbarBox = useRef<HTMLDivElement>(null);
  const footerBox = useRef<HTMLElement>(null);
  useViewHeight(scrollBox, navbarBox, footerBox);
  // the cards come out softly from under the navbar and into the footer (app/scroll-fade.ts)
  useEffect(() => watchPageFade(navbarBox.current, footerBox.current), []);
  // the page's scrollbar in the gutter beside the cards, along the part between the navbar and the footer (accounts)
  const pageBox = useRef<HTMLElement | null>(typeof document === 'undefined' ? null : document.documentElement);
  const columnBox = useRef<HTMLDivElement>(null);
  const pageRect = React.useCallback((): Rect => {
    const column = columnBox.current?.getBoundingClientRect();
    const top = navbarBox.current?.getBoundingClientRect().bottom ?? 0;
    const bottom = footerBox.current?.getBoundingClientRect().top ?? window.innerHeight;
    return { left: column?.left ?? 0, right: column?.right ?? 0, top, bottom };
  }, []);

  // the dashboard's data worked out of the facts (ui/useCompanyModel.ts, shared with the embed mode)
  const { mode, processed, pd, procIn, fye, filing, reporting, interim, quarterly, verdictFor, newest } = useCompanyModel(factsCache, chosenMode, preferUsd, company?.ticker, company?.sic);
  // the company verdict over its five areas (app/scorecard.ts), once per company, for the header chip, the navbar button
  // and the verdict panel; the panel's chosen area lives until another company, and the panel closes with it and in Compare
  const industryKind = pd?.industry.kind;
  const sc = useMemo(() => (pd ? scorecard(industryKind, verdictFor) : null), [!!pd, industryKind, verdictFor]);
  // the stars of every chart on the page, for the header and the verdict panel's title line (the sum of the sections' stars)
  const stars = useMemo(() => (pd ? starScore(pageVerdicts(pd, mode, verdictFor)) : null), [pd, mode, verdictFor]);
  const [area, setArea] = useState<Area | null>(null);
  useEffect(() => { setArea(null); setPanel((open) => (open === 'verdict' ? null : open)); }, [company?.ticker]);
  useEffect(() => { if (compare) setPanel((open) => (open === 'verdict' ? null : open)); }, [compare]);
  const goFromPanel = (key: string) => { setPanel(null); requestAnimationFrame(() => goToMetric(key)); };
  // its charts are drawn only while it is open and while it slides up (index.css .slide-wrap, 0.35 s): a closed panel
  // draws nothing and leaves no second copy of the page's charts
  const [verdictDrawn, setVerdictDrawn] = useState(false);
  useEffect(() => {
    if (panel === 'verdict') { setVerdictDrawn(true); return undefined; }
    const done = setTimeout(() => setVerdictDrawn(false), 400);
    return () => clearTimeout(done);
  }, [panel]);
  /** the dashboard threw while it drew: the red notice of ui/ErrorBoundary.tsx stands in its place */
  const [drawFailed, setDrawFailed] = useState(false);
  const searchGuard = useMemo(() => latestOnly(), []);
  useEffect(() => {
    document.title = compare
      ? `${t('Compare')} ${compare.join(', ')} - fundamentals`
      : company?.ticker ? `${company.ticker} - ${company.title || company.ticker} - fundamentals` : TITLE;
  }, [company?.ticker, company?.title, compare, lang]);

  // The provenance tooltip of a table cell (F16): one element for the page (ui/CellTipHost.tsx), the sections hand it
  // their mouse events, so a hover never re-renders the tables
  const tipApi = useRef<CellTipApi>(null);

  const log = useCallback((msg: string) => {
    console.log(msg);
    setLogs((p) => [...p.slice(-29), msg]);
  }, []);

  // the last company from IndexedDB (app/cache.ts): a search that began meanwhile wins over it
  useEffect(() => {
    const current = searchGuard.begin();
    cacheGet(LAST)
      .then((text) => {
        if (!current()) return;
        let cached: any = null;
        try {
          cached = JSON.parse(text || 'null');
        } catch {
          // a broken entry is no cache
        }
        // a link to another company does not show the cached one first
        if (cached?.facts && cached?.company && (!urlPending.current || cached.company.ticker === urlPending.current)) {
          urlPending.current = null;
          const comp: Company = cached.company;
          restored.current = comp;
          fromCache.current = true;
          setCompany(comp);
          setFactsCache(normalizeFacts(cached.facts));
          setTicker(comp.ticker || prefs.ticker);
          setDataOk(true);
          log(`✅ Restored ${comp.ticker} (cache)`);
          // the copy is on screen; the published file replaces it when newer (not awaited: the page does not wait)
          void loadStaticFacts(comp.ticker).then((file) => {
            if (!file || !current() || !isNewerCopy(file.company.updated, comp.updated)) return;
            restored.current = file.company;
            // this one is written back, also when React draws it in one go with the restored copy
            fromCache.current = false;
            setCompany(file.company);
            setFactsCache(file.facts);
            log(`✅ CACHE ./data/fundamentals/${comp.ticker}.json`);
          });
        }
      })
      .finally(() => setRestoring(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // every change of the choices is saved at once (no beforeunload: the stored record is always current)
  useEffect(() => {
    savePrefs(storage(), { ticker, mode: chosenMode, view, scale: textScale.get(), dataSource, preferUsd, qLine: chartPeriods.get().line, periodOverrides: chartPeriods.get().overrides, colourBy: chartColourBy.get() });
  }, [ticker, chosenMode, view, dataSource, preferUsd]);

  // the company on screen goes to IndexedDB for the next visit; localStorage stays free of the facts (U28)
  useEffect(() => {
    if (!company || !factsCache) return;
    if (fromCache.current) {
      fromCache.current = false;
      return;
    }
    void cacheSet(LAST, JSON.stringify({ facts: factsCache, company }));
  }, [company, factsCache]);

  useEffect(() => {
    // screen readers and the browser's hyphenation and translation read the page language here (U26)
    document.documentElement.lang = lang;
  }, [lang]);

  const init = async () => {
    setTkL(true);
    setError(null);
    setLogs([]);
    log('Probing www.sec.gov proxy…');
    let probed = false;
    try {
      // Prefer static tickers on GitHub Pages
      let data: any = null;
      try {
        const r = await fetch(staticDataUrl('company_tickers.json', document.baseURI));
        if (r.ok) {
          data = await r.json();
          const n = data && typeof data === 'object' ? Object.keys(data).length : 0;
          if (n >= 50) {
            setTickers(data);
            setWwwOk(true);
            log(`✅ static tickers (${n})`);
            setTkL(false);
            return;
          }
          data = null;
        }
      } catch {}

      // a hosted page in CACHE mode does not ask the local proxies (U10)
      if (!shouldProbeLocal(window.location.hostname, dataSource, proxyUrlSet)) {
        throw new Error(`static ${staticDataUrl('company_tickers.json', document.baseURI)} not available`);
      }
      const cands = [
        ...new Set(
          [wwwProxyUrl, ...WWW_CANDIDATES, ...UNIFIED].filter(Boolean) as string[],
        ),
      ];
      probed = true;
      const { base, res } = await probe(cands, '/files/company_tickers.json');
      setWwwOk(true);
      setWwwBase(base);
      log(`✅ www proxy: ${base}`);
      data = await res.json();
      setTickers(data);
      log(`✅ ${Object.keys(data).length} tickers`);
    } catch (e: any) {
      log(`❌ ${e.message}`);
      const statuses = e instanceof ProbeFailed ? e.statuses : [];
      setError({
        kind: loadErrorKind({ list: true, listed: false, cacheMiss: true, probed, statuses }),
        sym: null,
        cik: null,
        cacheMiss: true,
        detail: e.message,
      });
      setWwwOk(false);
    } finally {
      setTkL(false);
      setListTried(true);
    }
  };

  useEffect(() => {
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async (sym: string) => {
    // Every await below is followed by `if (!current()) return`: a newer search owns the state.
    const current = searchGuard.begin();
    sym = (sym || '').trim().toUpperCase();
    // The loaded company stays on screen (dimmed) until the new one arrives, and stays after a failure (U8)
    setError(null);
    setFailed(null);
    if (!sym) return;
    // the App's symbol is what was searched last: saved in the choices, shown again by the field (ui/TickerSearch.tsx)
    setTicker(sym);
    // Allow refresh even while tickers still loading if we already know CIK from company/cache
    setLoading(true);
    setLogs([]);
    // what happened, for the words of the Banner (app/load-error.ts)
    let listed = true;
    let cacheMiss = false;
    let probed = false;
    let empty = false;
    let cik: string | null = null;
    try {
      let co: any = null;
      if (tickers) {
        co = findTicker(tickers, sym);
      }
      if (!co && company?.ticker === sym && company?.cik) {
        co = { ticker: company.ticker, title: company.title, cik_str: Number(company.cik) };
      }
      const saved = restored.current;
      if (!co && saved?.ticker === sym && saved?.cik) {
        co = {
          ticker: saved.ticker,
          title: saved.title,
          cik_str: Number(saved.cik),
        };
      }
      if (!co) {
        // CACHE may still have ./data/fundamentals/{TICKER}.json even if ticker map is stubby
        if (dataSource === 'cache') {
          const cachedFile = await loadStaticFacts(sym);
          if (!current()) return;
          if (cachedFile) {
            setDataOk(true);
            setWwwOk(true);
            setFactsCache(cachedFile.facts);
            setCompany(cachedFile.company);
            log(`${sym} → CIK ${cachedFile.company.cik}`);
            log(`✅ CACHE ./data/fundamentals/${sym}.json`);
            log('✅ Done');
            return;
          }
          cacheMiss = true;
        }
        listed = false;
        throw new Error(`"${sym}" not found`);
      }
      cik = String(co.cik_str ?? co.cik).padStart(10, '0');
      log(`${sym} → CIK ${cik}`);

      // --- CACHE mode: same-origin ./data/fundamentals/{TICKER}.json (options-desk pattern) ---
      if (dataSource === 'cache') {
        const cachedFile = await loadStaticFacts(sym);
        if (!current()) return;
        if (cachedFile) {
          setDataOk(true);
          setWwwOk(true);
          setFactsCache(cachedFile.facts);
          setCompany(cachedFile.company);
          log(`✅ CACHE ./data/fundamentals/${sym}.json`);
          log('✅ Done');
          return;
        }
        cacheMiss = true;
        // a hosted page stops here (U10); a local one falls through to the proxy
        if (!shouldProbeLocal(window.location.hostname, dataSource, proxyUrlSet)) {
          throw new Error(`CACHE miss ./data/fundamentals/${sym}.json`);
        }
        log(`CACHE miss ./data/fundamentals/${sym}.json — trying LIVE proxy`);
      }

      // --- LIVE mode: SEC via proxy ---
      const dataCands = [
        ...new Set(
          [dataProxyUrl, dataBase || '', ...DATA_CANDIDATES, ...UNIFIED].filter(
            Boolean,
          ) as string[],
        ),
      ];
      probed = true;
      const { base, res } = await probe(
        dataCands,
        `/api/xbrl/companyfacts/CIK${cik}.json`,
      );
      if (!current()) return;
      setDataOk(true);
      setDataBase(base);
      log(`✅ data proxy: ${base}`);
      if (wwwBase) log(`✅ www proxy: ${wwwBase}`);
      const raw = await res.json();
      if (!current()) return;
      const facts = normalizeFacts(raw);
      if (!hasUsableFacts(facts)) {
        empty = true;
        throw new Error('No usable fact taxonomies in companyfacts');
      }
      setFactsCache(facts);
      const comp: Company = { title: co.title || raw?.entityName, cik, ticker: sym, source: 'live', updated: new Date().toISOString() };
      setCompany(comp);
      log('✅ Done');
    } catch (e: any) {
      if (!current()) return;
      log(`❌ ${e.message}`);
      const statuses = e instanceof ProbeFailed ? e.statuses : [];
      setError({ kind: loadErrorKind({ listed, cacheMiss, probed, statuses, empty }), sym, cik, cacheMiss, detail: e.message });
      // the saved company is the one still on screen: a typo must not wipe it
      setFailed(sym);
    } finally {
      if (current()) setLoading(false);
    }
  };

  // the companies of Compare mode: the one on screen as it is, the others the way the navbar search loads them
  const loadCompare = (sym: string) =>
    loadCompareCompany(sym, {
      dataSource,
      probeLocal: shouldProbeLocal(window.location.hostname, dataSource, proxyUrlSet),
      shown: company && factsCache ? { facts: factsCache, company } : null,
      tickers,
      loadStatic: (s) => loadStaticFacts(s),
      loadLive: async (cik) => {
        const cands = [...new Set([dataProxyUrl, dataBase || '', ...DATA_CANDIDATES, ...UNIFIED].filter(Boolean) as string[])];
        const { res } = await probe(cands, `/api/xbrl/companyfacts/CIK${cik}.json`);
        return res.json();
      },
    });
  const compareEntries = useCompareData(compare ?? NO_COMPARE, chosenMode, preferUsd, dataSource, loadCompare);

  // Retry repeats what failed (U9): the last failed search, or the ticker list when that is what failed
  // the address follows the company on screen, the period and the view: a new company is a new history entry, a switch
  // replaces the entry (U6); a failed search leaves the address of the company still on screen. While Back or Forward
  // brings another company (`navTo`), the address already names it and is left alone until it is on screen
  const navTo = useRef<string | null>(null);
  const lastShown = useRef<string | undefined>(undefined);
  const wasComparing = useRef(!!compare);
  useEffect(() => {
    const shown = company?.ticker;
    // entering or leaving Compare is a new history entry, a company added or taken out replaces it
    const toggled = !!compare !== wasComparing.current;
    wasComparing.current = !!compare;
    if (navTo.current) {
      if (shown !== navTo.current) return;
      navTo.current = null;
    }
    const now = readUrlState(window.location.search);
    const changed = !!shown && !!lastShown.current && shown !== lastShown.current;
    if (shown) lastShown.current = shown;
    writeUrlState({ ticker: shown ?? now.ticker, mode: chosenMode, view, compare: compare ?? undefined }, toggled || (changed && now.ticker !== shown) ? 'push' : 'replace');
  }, [company?.ticker, chosenMode, view, compare]);

  // the company of a link, once the cache and the ticker list had their turn
  useEffect(() => {
    if (restoring || !listTried || !urlPending.current) return;
    const sym = urlPending.current;
    urlPending.current = null;
    void search(sym);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoring, listTried]);

  // Back and Forward: the address of that entry is drawn again (its period, view and company)
  const searchRef = useRef(search);
  searchRef.current = search;
  const shownTicker = useRef<string | undefined>(undefined);
  shownTicker.current = company?.ticker;
  useEffect(() => {
    const onPop = () => {
      const s = readUrlState(window.location.search);
      if (s.mode) setMode(s.mode);
      if (s.view) setView(s.view);
      setCompare(s.compare?.length ? s.compare : null);
      if (s.ticker && s.ticker !== shownTicker.current) {
        navTo.current = s.ticker;
        void searchRef.current(s.ticker);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const retry = () => {
    if (tickers && failed) search(failed);
    else init();
  };

  /** what the provenance tooltip of a table cell says (F16): the row key and the column index of the cell */
  const tipInfo = (key: string, col: number): CellInfo | null => {
    if (!pd) return null;
    // every row of every industry's statements (app/statements.ts rowDef)
    const row = rowDef(key);
    if (!row) return null;
    const m = row.def;
    const computed = row.computed;
    const d = (computed ? pd.computedSeries : pd.metricSeries)[m.key]?.[col];
    if (!d) return null;
    const source = (computed ? pd.computedSource : pd.metricSource)[m.key];
    const unit = rowUnit(m.unit, source?.currency, null);
    const how = d.derived
      ? derivedText(d.derived).replace(/^[^:]*:\s*/, '')
      : computed
        ? rowTip(m.key, mode) || t('computed from the rows of this column')
        : d.periodKey === TTM_KEY
          ? t('Trailing twelve months: the sum of the last 4 quarters')
          : undefined;
    return {
      title: `${rowLabel(m.key, m.label, mode)}, ${d.periodKey === TTM_KEY ? t('TTM') : pd.getLabel(d.periodKey)}`,
      value: d.nm ? t('n/m') : `${formatValue(d.value, m.unit)}${unit ? ` ${unit}` : ''}`,
      ...(d.nm ? { note: notMeaningfulText(d.nm) } : {}),
      ...(how ? { how } : {}),
      ...(d.src ? { prov: d.src } : {}),
    };
  };

  // the panels' tones: both themes in one class list (Tailwind dark: variants, U29), so no component takes the theme
  const bdr = 'border-slate-200 dark:border-slate-800';
  const inp = `bg-slate-50 border-slate-300 dark:bg-slate-800 dark:border-slate-700 ${BRAND.text}`;
  const mt = 'text-slate-500 dark:text-slate-400';
  const t1 = 'text-slate-800 dark:text-slate-100';
  const t2 = 'text-slate-600 dark:text-slate-300';
  const hR = 'hover:bg-slate-50 dark:hover:bg-slate-700/20';
  /** Proxy health is only meaningful in LIVE mode; CACHE mutes the indicators. */
  const proxyLive = dataSource === 'live';
  const proxyStatusCls = (ok: boolean) =>
    !proxyLive ? 'text-slate-400 dark:text-slate-500' : ok ? BRAND.ok : 'text-red-500';
  const proxyStatusLabel = (ok: boolean) =>
    !proxyLive ? t('● n/a') : ok ? t('● online') : t('● offline');

  // the period switch of the navbar (app/period.ts): the page's mode with the line of its quarterly charts; TTM applies
  // only to the charts of one company, elsewhere it shows as Quarters, switched off with the reason
  const { line } = useStore(chartPeriods);
  const pageScope: PeriodScope = { interim, quarterly, table: view === 'T', compare: !!compare && view === 'C' };
  const choosePeriod = (p: Period) => {
    setMode(modeOf(p));
    setPagePeriod(p);
  };
  const showCurrencyPreference = Boolean(pd?.primaryCurrency && pd.primaryCurrency !== 'USD');
  const debugStatus = loading || tkL
    ? t('Loading')
    : error
      ? t('Error: {detail}', { detail: error.detail.split('\n')[0] ?? '' })
      : company && dataOk
        ? t('Ready')
        : t('Idle');

  // one component in the toolbar and in Settings: the icon is the theme in use, the title says what a click does
  const themeButton = <ThemeButton theme={theme} />;

  return (
    // it looks one screen tall like accounts (owner 2026-11-23 there: the footer must always be visible): the navbar stays
    // on top (sticky), the footer in the bottom gutter (fixed), the cards pass under both. The window scrolls the page, not
    // a box inside it (owner 2026-12-04: GoFullPage and other full-page captures see only a page the window scrolls)
    <div className="flex min-h-dvh flex-col font-sans" data-shell>
      <div ref={navbarBox} className="sticky top-0 z-40 shrink-0 bg-slate-100 px-4 pt-4 lg:px-6 lg:pt-6 dark:bg-slate-950" data-navbar data-page-fade>
        {/* the navbar of the sibling apps (UI review U31, accounts ui/App.tsx): the logo left, the icon buttons right
            (log, settings, language, theme last), one inset and corner shared with the cards; between them the ticker
            search and the period and view switches, fundamentals' own content. A phone (U1): ☰, the logo and the theme
            button in one row, the icon buttons folded under ☰ (ui/MobileMenu.tsx), the search field on its own row and the
            period and view on the next, as wide as the field; from sm up the buttons share the logo's row, from xl up everything
            is one row */}
        <div className="relative">
        <header className={`flex flex-wrap items-center gap-x-1 gap-y-0 sm:gap-x-5 sm:gap-y-2 ${BAR}`}>
          {/* ✕ of the phone menu closes an open panel too (owner 2026-12-04: Settings opened from the menu had no other way
              to close on a phone) */}
          <MenuToggle open={menuOpen} onToggle={() => { if (menuOpen) setPanel(null); setMenuOpen(!menuOpen); }} />
          <h1 className="m-0 flex flex-1 justify-center leading-none sm:flex-none"><Logo /></h1>
          {phone && <Slot slot={themeHome} />}

          {/* the search and the period and view switches: one row from xl up between the logo and the buttons (at lg the
              Russian words left the search field 26 px wide), their own row below xl, the search field at least 14 rem
              wide (the switches wrap under it first) and on a row of its own on a phone */}
          <div className="order-last flex w-full flex-wrap items-center gap-x-3 gap-y-2 max-sm:mt-2 max-sm:pb-1 xl:order-none xl:w-auto xl:min-w-0 xl:flex-1 xl:flex-nowrap xl:gap-x-5">
            <TickerSearch ticker={ticker} tickers={tickers} loading={loading} onSearch={(sym) => { navTo.current = null; setCompare(null); void search(sym); }} />

            {/* period and view: labeled tracks (U25, U31); letters on a phone, words from sm up, the full name always in
                the title and the accessible name. One period switch, Annual | Quarters | TTM | Interim, the page's choice
                (a chart's own one is set in its big view, ui/PeriodPills.tsx); the groups wrap whole, never inside a track */}
            {/* a phone (owner 2026-12-04: the switches "below input not good designed"): one row exactly as wide as the
                search row, the period filling it and the view at its right end, so both edges line up with the field */}
            <PeriodViewSwitches period={shownPeriod(periodOf(compare ? chosenMode : mode, line), pageScope)} onPeriod={choosePeriod} offOf={(p) => periodOff(p, pageScope)} view={view} onView={setView} />
          </div>

          <div className="hidden flex-1 sm:block xl:hidden" />
          {/* the folded row of a phone; from sm up its wrappers leave no box and the buttons lie in this row (index.css .nav-fold) */}
          <div id="nav-buttons" className={`slide-wrap nav-fold ${menuOpen ? 'open' : ''}`} inert={phone && !menuOpen}><div className="slide-inner">
          <div className="flex w-full items-center justify-evenly gap-0.5 sm:w-auto sm:justify-end sm:-ml-[9px]">
            {/* order (accounts, owner 2026-12-05: "switch on navbar settings and guide icons"): the log, the Guide (pattern in-app-guide), settings, language, then the theme last on the right */}
            <VerdictNavButton verdict={!compare && sc ? sc.verdict : null} open={panel === 'verdict'} onToggle={() => togglePanel('verdict')} />
            <LogButton open={panel === 'debug'} onToggle={() => togglePanel('debug')} state={{ live: dataSource === 'live', wwwOk, dataOk, busy: tkL || loading }} />
            <GuideButton open={guideOpen} onOpen={() => openGuide()} />
            <button
              type="button"
              onClick={() => togglePanel('settings')}
              title={t('Settings')}
              aria-label={t('Settings')}
              aria-expanded={panel === 'settings'}
              aria-controls="settings-wrap"
              className={`tb ${panel === 'settings' ? 'on' : ''}`}
            >
              ⚙️
            </button>
            <LangButton />
            {phone ? <Slot slot={themeAway} /> : themeButton}
          </div>
          </div></div>
        </header>
        {phone && <Traveler away={menuOpen} home={themeHome} target={themeAway}>{themeButton}</Traveler>}
        </div>
      </div>
      {/* the panels slide down OVER the page under the navbar, one open at a time; the navbar's button, ✕ and Escape close
          them, a press on the page does not (owner 2026-12-03) */}
      <Guide open={guideOpen} onClose={closeGuide} />
      <SlidePanel
        id="settings-wrap"
        open={panel === 'settings'}
        title={t('Settings')}
        onClose={() => setPanel(null)}
        tools={
          <SettingsResets />
        }
      >
        <SettingsBody
          mt={mt}
          t1={t1}
          t2={t2}
          inp={inp}
          bdr={bdr}
          hR={hR}
          theme={theme}
          dataSource={dataSource}
          setDataSource={setDataSource}
          showCurrencyPreference={showCurrencyPreference}
          preferUsd={preferUsd}
          setPreferUsd={setPreferUsd}
          proxyStatusCls={proxyStatusCls}
          proxyStatusLabel={proxyStatusLabel}
          wwwOk={wwwOk}
          dataOk={dataOk}
          wwwProxyUrl={wwwProxyUrl}
          setWwwProxyUrl={setWwwProxyUrl}
          dataProxyUrl={dataProxyUrl}
          setDataProxyUrl={setDataProxyUrl}
          wwwBase={wwwBase}
          dataBase={dataBase}
          company={company}
          local={local}
          onProxyRetry={() => {
            setWwwOk(false);
            setDataOk(false);
            init();
          }}
        />
      </SlidePanel>
      <SlidePanel id="verdict-wrap" open={panel === 'verdict'} title={t('Overview')} tools={sc ? <VerdictHead sc={sc} stars={stars} /> : undefined} onClose={() => setPanel(null)}>
        {verdictDrawn && sc && pd && !compare && (
          <div className="flex flex-col gap-4">
            <OldDataNotice newest={newest} lang={lang} />
            <VerdictPanel sc={sc} area={area ?? defaultArea(sc) ?? 'growth'} onArea={setArea} pd={pd} mode={mode} procIn={procIn} avail={{ interim, quarterly }} verdictFor={verdictFor} onGo={goFromPanel} />
          </div>
        )}
      </SlidePanel>
      <SlidePanel id="debug-wrap" open={panel === 'debug'} title={t('Debug')} onClose={() => setPanel(null)}>
        <DebugBody
          mt={mt}
          t1={t1}
          t2={t2}
          bdr={bdr}
          error={error}
          loading={loading}
          tkL={tkL}
          debugStatus={debugStatus}
          company={company}
          ticker={ticker}
          dataSource={dataSource}
          mode={mode}
          pd={pd}
          preferUsd={preferUsd}
          reporting={reporting}
          proxyStatusCls={proxyStatusCls}
          proxyStatusLabel={proxyStatusLabel}
          wwwOk={wwwOk}
          dataOk={dataOk}
          wwwBase={wwwBase}
          dataBase={dataBase}
          wwwProxyUrl={wwwProxyUrl}
          dataProxyUrl={dataProxyUrl}
          logs={logs}
        />
      </SlidePanel>

      {/* the content: the cards start one gutter below the navbar and end one gutter above the bottom, where the footer
          sits (its bottom padding is the footer's height). It is the page's main landmark (U25), the navbar its header, the
          footer its footer */}
      <main ref={scrollBox} className="flex-1 px-4 pb-4 lg:px-6 lg:pb-6" data-scroll>
        <div ref={columnBox} className="flex flex-col gap-4 pt-4 lg:gap-6 lg:pt-6">
        {/* what loads and what came on screen, for a screen reader (U13); a failure is the Banner's alert */}
        {/* a notice in place of the dashboard (facts that could not be processed or drawn) is no company on screen */}
        <StatusLine status={loadStatus({ listLoading: tkL, loading, ticker, failed: !!error || !!processed?.error || drawFailed, company, compare })} />
        {error && (
          <Banner>
            <div className="flex flex-col gap-2" data-load-error={error.kind}>
              <div className="flex items-start gap-2">
                <span className="flex-shrink-0">✕</span>
                <span className="flex-1 min-w-0 break-words">
                  {loadErrorText(error)}{' '}
                  {error.kind === 'not-cached' && error.cik && (
                    <a href={edgarUrl(error.cik)} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                      {t('Its filings on SEC EDGAR')}
                    </a>
                  )}
                  {error.kind !== 'not-cached' && error.kind !== 'unknown-ticker' && (
                    <span className="opacity-70">{t('The details are in Debug.')}</span>
                  )}
                </span>
              </div>
              {error.kind === 'proxy-down' && local && (
                <div className="pl-5">
                  <ProxyHelp codeClass="bg-rose-100 text-rose-800 dark:bg-slate-900 dark:text-[var(--brand-strong)]" />
                </div>
              )}
              <div className="pl-5">
                <button type="button" onClick={retry} className="text-xs hover:underline font-semibold">
                  {t('Retry')}
                </button>
              </div>
            </div>
          </Banner>
        )}

        {compare && (
          <ErrorBoundary resetKey={`${compare.join(',')}|${chosenMode}|${view}|${preferUsd}`}>
            <CompareView list={compare} entries={compareEntries} mode={chosenMode} view={view} dataSource={dataSource} tickers={tickers}
              onAdd={(sym) => setCompare((l) => addCompany(l ?? [], sym))}
              onRemove={(sym) => setCompare((l) => { const next = removeCompany(l ?? [], sym); return next.length ? next : null; })}
              onClose={() => withTransition('vt-compare', () => setCompare(null))} />
          </ErrorBoundary>
        )}

        {!compare && company && processed?.error && <DrawFailed error={processed.error} />}

        {!compare && company && pd && (
          // the company on screen stays while another loads or after it failed, dimmed (U8, U13). A dashboard that throws
          // while it draws shows the red notice with the resets; another company, period, view or currency draws it again (U14)
          <ErrorBoundary resetKey={`${company.ticker}|${mode}|${view}|${preferUsd}`} onFail={setDrawFailed}>
            <Dashboard newest={newest} company={company} pd={pd} fiscalYearEnd={fye} newestFiling={filing ?? null} mode={mode} view={view} interim={interim} quarterly={quarterly} procIn={procIn} verdictFor={verdictFor} lang={lang} dim={loading || !!error} busy={loading} tipApi={tipApi}
              onCompare={() => withTransition('vt-compare', () => setCompare([company.ticker ?? ticker]))} scorecard={sc} stars={stars} verdictOpen={panel === 'verdict'} onVerdict={() => togglePanel('verdict')} />
          </ErrorBoundary>
        )}

        {!compare && company && pd && (
          <CellTipHost api={tipApi} infoOf={tipInfo} cik={company.cik} reset={`${company.ticker}|${mode}|${view}|${lang}|${preferUsd}`} />
        )}

        {!compare && !company && !loading && !restoring && tickers && (
          <div className={`text-center py-20 ${mt}`}>{t('Enter a ticker (AAPL, MSFT, NVDA…)')}</div>
        )}
        </div>
      </main>
      {/* always in sight, centred in the bottom gutter (16 px, 24 px from lg), the accounts footer */}
      <footer ref={footerBox} data-page-foot className="fixed inset-x-0 bottom-0 z-30 flex min-h-4 shrink-0 bg-slate-100 dark:bg-slate-950 items-center justify-center px-4 text-center text-[0.625rem] leading-tight text-slate-600 dark:text-slate-400 lg:min-h-6 lg:px-6">
        <a href={REPO_URL} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-slate-900 dark:hover:text-slate-200">
          daggerok &copy; {new Date().getFullYear()}
        </a>
      </footer>
      <GutterScrollbars box={pageBox} frame={columnBox} page={pageRect} />
    </div>
  );
}

