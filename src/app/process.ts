/// <reference lib="esnext" />
// What the screen shows of one company's facts in one mode (moved out of main.tsx unchanged, UI review U34 step 1): the
// rows of every section per period column, the ratios computed from them, where each value comes from (provenance, the
// SEC unit and currency), why a ratio has no number (n/m) and the column labels. Pure: facts in, series out; the App
// derives it once per facts, mode and currency preference (a useMemo)
import { CON, DEBT_PARTS, debtAt, EXTRA_CON, extractExtras, extractIndustry, extractParts, extractRows, INDUSTRY_ROWS, perShareCounts } from '../concepts';
import {
  detectPrimaryCurrency,
  equityRatio,
  inspectReporting,
  periodLabels,
  revenueCheck,
  type NotMeaningful,
  type ReportingInfo,
  type RevenueCheck,
} from '../data-utils';
import {
  TTM_KEY,
  averageBalance,
  derivedKind,
  isQuarterKey,
  isYearKey,
  newestQuarter,
  trailingQuarters,
  trailingSum,
  yearEarlier,
  yearsEarlier,
  type DerivedKind,
} from './quarters';
import { industryKind, type IndustryKind } from './industry';
import {
  BANK_NM,
  cagr,
  daysOf,
  ffoOf,
  growth,
  type Metric,
  minus,
  netDebtOf,
  over,
  overAverageEquity,
  percentOf,
  plus,
  shareGrowth,
  shareholderReturn,
} from './metrics';
import { provenanceOf, type Provenance } from './provenance';
import type { Mode } from './prefs';
import { ALL_SECTIONS, FLOW_KEYS, TTM_LINE_ROWS } from './statements';
import { pickInterimKeys } from './interim';

/** the value of a row at a column */
type Get = (key: string, periodKey: any) => any;

/** the SEC unit and the currency of a row's first fact; computed rows have a currency only where their inputs agree */
export type MetricSource = { secUnit: string | null; currency: string | null };

/** a revenue cell that may not be the total (F1, F2): the check that failed and the other revenue tags of its filing */
export type RevenueWarning = { check: RevenueCheck; otherTags: Array<{ concept: string; val: number }> };

/** one cell of a row: its period column, its value, or why it has none (`nm`, a key of the n/m texts) */
export type Point = {
  label: string;
  value: number | null;
  periodKey: string;
  nm?: string;
  src?: Provenance;
  derived?: DerivedKind;
  warn?: RevenueWarning;
};

/** what proc() hands the screen */
export type Processed = {
  metricSeries: Record<string, Point[]>;
  computedSeries: Record<string, Point[]>;
  metricSource: Record<string, MetricSource>;
  computedSource: Record<string, MetricSource>;
  reporting: ReportingInfo;
  primaryCurrency: string | null;
  preferUsd: boolean;
  /** the columns, oldest first; Q mode ends with the TTM column when the flows have one */
  periodKeys: string[];
  /** the header text of a column */
  getLabel: (periodKey: string) => string;
  /** the industry whose statements the dashboard shows (app/industry.ts): by the SIC code, else by the tags */
  industry: IndustryKind;
  /**
   * Q mode: the line of every row at each quarter over the trailing twelve months, the TTM line of the charts (owner
   * 2026-12-03): a flow is the sum of the 4 quarters to it (EPS too: only when all 4 have one), a ratio of flows its
   * formula over those sums (app/statements.ts TTM_LINE_ROWS), a balance and every other row its quarterly value. Empty
   * in the other modes
   */
  ttmSeries: Record<string, Point[]>;
};

/** a row has something to show: a value or an n/m mark in at least one column */
export const hasValues = (series: readonly Point[] | undefined): boolean => !!series && series.some((d) => d.value != null || !!d.nm);

let runs = 0;
/** how many times the facts were processed: the render test proves the App derives it once per facts, mode and currency
 * choice, never again for a keystroke, a panel or the theme (U34, U35) */
export const procRuns = (): number => runs;

/** `sic`: the SIC code of the cache wrapper (none in LIVE mode, then the tags of the facts decide the industry) */
export function proc(facts: any, mode: Mode, preferUsd: boolean, ticker?: string, sic?: string | number | null): Processed {
  runs += 1;
  const primaryCurrency = detectPrimaryCurrency(facts, mode);
  const preference = { preferUsd, preferredCurrency: primaryCurrency };
  const ex: Record<string, any[]> = extractRows(facts, mode, preference, ticker);
  // Every debt and share count concept on its own: totalDebt combines the debt parts without
  // double counting, perShareCounts checks the share count against net income / EPS.
  const debtParts = extractParts(facts, DEBT_PARTS, mode, preference);
  const shareCounts = perShareCounts(ex, extractParts(facts, CON.sharesOut, mode, preference));
  // Dividend facts may use declaration/payment dates rather than the statement end. Keep them as series values,
  // but never let them introduce or shift the shared financial-statement period axis.
  const allE = Object.entries(ex).filter(([key]) => key !== 'dividendsPaid' && key !== 'dividendPerShare').flatMap(([, rows]) => rows) as any[];
  // the core metric rows (F15) join after the columns are known: a period tagged only there adds no column
  Object.assign(ex, extractExtras(facts, mode, preference));
  // the rows of the bank, insurer and REIT statements join the same way (F17)
  Object.assign(ex, extractIndustry(facts, mode, preference));
  // banks, brokers and insurers: the industrial ratios are n/m where they are shown (Compare, F17)
  const industry = industryKind(sic, facts, CON.revenue);
  const financial = industry.kind === 'bank' || industry.kind === 'insurer' ? industry.kind : null;
  const source: Record<string, MetricSource> = {};
  for (const [key, rows] of Object.entries(ex)) {
    const first = rows[0];
    source[key] = {
      secUnit: first?._secUnit || null,
      currency: first?._currency || null,
    };
  }

  // Keys are period end dates (`${end}|FY` for annual columns in Q mode, `${end}|${start}` in
  // I mode), so a plain string sort is chronological: a Q4 column comes right before its fiscal year.
  const everyKey = [...new Set(allE.map((row) => row._periodKey).filter(Boolean))].sort();
  // I mode: the columns of one length (three months, else half-years), so a chart never mixes lengths (app/interim.ts)
  const periodKeys = mode === 'I' ? pickInterimKeys(everyKey) : everyKey;

  const labelByKey = periodLabels(allE, mode);
  const rowAt = (key: string, periodKey: any) => ex[key]?.find((row: any) => row._periodKey === periodKey);
  const raw = (key: string, periodKey: any) => rowAt(key, periodKey)?.val;
  // Q mode: the trailing twelve months of a flow at a quarter column, its opening balance one year earlier (app/quarters.ts)
  const quarterKeys = mode === 'Q' ? periodKeys.filter(isQuarterKey) : [];
  const yearKeys = mode === 'Q' ? periodKeys.filter(isYearKey) : [];
  const newest = mode === 'Q' ? newestQuarter(periodKeys) : undefined;
  const ttmAt = (key: string, quarterKey: string) => {
    const four = trailingQuarters(quarterKeys, quarterKey);
    return four ? trailingSum(four.map((q) => raw(key, q))) : null;
  };
  const ttmColumn = (key: string) => (FLOW_KEYS.has(key) && newest ? ttmAt(key, newest) ?? undefined : undefined);
  const hasTtm = newest !== undefined && [...FLOW_KEYS].some((key) => !(key in EXTRA_CON) && !(key in INDUSTRY_ROWS) && ttmColumn(key) !== undefined);
  // the TTM column at the newest end holds the flows summed over the last 4 quarters; balances stay empty there
  const pK = hasTtm ? [...periodKeys, TTM_KEY] : periodKeys;
  const gv: Get = (key, periodKey) => (periodKey === TTM_KEY ? ttmColumn(key) : raw(key, periodKey));
  /** a flow over the twelve months that end at the column: the year itself, or the last 4 quarters */
  const trailing = (key: string, periodKey: string): number | null => {
    const at = periodKey === TTM_KEY ? newest : periodKey;
    if (!at) return null;
    if (isYearKey(at)) return raw(key, at) ?? null;
    return ttmAt(key, at);
  };
  /** I mode: the length of a period keyed `${end}|${start}` in days, null for a balance sheet date */
  const lengthOf = (key: string): number | null => {
    const [end, start] = key.split('|');
    return start ? (Date.parse(end!) - Date.parse(start)) / 86_400_000 : null;
  };
  /**
   * The column `years` fiscal years before (one by default): Q mode quarters among quarters and years among years, I mode
   * among periods of the same length, none for TTM (app/quarters.ts yearsEarlier)
   */
  const earlierKey = (periodKey: string, years = 1): string | undefined => {
    if (periodKey === TTM_KEY) return undefined;
    if (mode === 'Q') return yearsEarlier(isYearKey(periodKey) ? yearKeys : quarterKeys, periodKey, years);
    if (mode === 'I') {
      const length = lengthOf(periodKey);
      if (length == null) return undefined;
      const like = periodKeys.filter((key) => {
        const other = lengthOf(key);
        return other != null && Math.abs(other - length) <= 15;
      });
      return yearsEarlier(like, periodKey, years);
    }
    return yearsEarlier(periodKeys, periodKey, years);
  };
  /** the average of a balance at the column and one fiscal year before it (Q mode TTM: at the newest quarter) */
  const averageAt = (key: string, periodKey: string): number | null => {
    const close = periodKey === TTM_KEY ? newest : periodKey;
    if (!close) return null;
    const open = earlierKey(close);
    return open ? averageBalance(raw(key, open), raw(key, close)) : null;
  };
  /** the column whose balance sheet a ratio reads: the newest quarter for TTM */
  const balanceKey = (periodKey: string): string | undefined => (periodKey === TTM_KEY ? newest : periodKey);
  /**
   * A flow over the twelve months to the column, for ratios that set a flow against a balance: Y the year, Q the year or
   * the last 4 quarters (TTM), I only a period about a year long
   */
  const twelve = (key: string, periodKey: string): number | null => {
    if (mode === 'Q') return trailing(key, periodKey);
    if (mode === 'I') {
      const length = lengthOf(periodKey);
      if (length == null || length < 340 || length > 380) return null;
    }
    return raw(key, periodKey) ?? null;
  };
  /** growth over the same period a year earlier: a quarter against the same quarter, TTM against the TTM a year earlier */
  const yoy = (key: string, periodKey: string, rule: (current: unknown, earlier: unknown) => Metric = growth): Metric => {
    if (periodKey === TTM_KEY) {
      const before = newest ? yearEarlier(quarterKeys, newest) : undefined;
      return rule(ttmColumn(key), before ? ttmAt(key, before) : null);
    }
    const before = earlierKey(periodKey);
    return rule(raw(key, periodKey), before ? raw(key, before) : null);
  };
  /** compound growth over `years`: Q mode on the twelve months to the column (the year or TTM) */
  const cagrAt = (key: string, periodKey: string, years: number): Metric => {
    const close = mode === 'Q' ? balanceKey(periodKey) : periodKey;
    const open = close ? earlierKey(close, years) : undefined;
    if (!close || !open) return { value: null };
    const like = (at: string) => (mode === 'Q' ? trailing(key, at) : raw(key, at) ?? null);
    return cagr(like(close), like(open), years);
  };
  /**
   * total debt (as Debt/Equity reads it) minus cash and equivalents and minus short-term investments at a balance sheet
   * column; the investments only when the cash line does not hold them already and their currency matches
   */
  const netDebtAt = (periodKey: string | undefined): number | null => {
    if (!periodKey || periodKey === TTM_KEY || !compatible('cash', 'equity')) return null;
    const investments = compatible('cash', 'equity', 'shortTermInvestments') ? raw('shortTermInvestments', periodKey) : null;
    const cashHoldsInvestments = rowAt('cash', periodKey)?._concept === 'CashCashEquivalentsAndShortTermInvestments';
    return netDebtOf(debtAt(debtParts, periodKey, currency('equity'), ticker), raw('cash', periodKey), investments, cashHoldsInvestments);
  };
  const gl = (periodKey: any) =>
    periodKey === TTM_KEY ? TTM_KEY : labelByKey.get(String(periodKey)) || String(periodKey);
  const currency = (key: string) => source[key]?.currency || null;
  const compatible = (...keys: string[]) => {
    const currencies = keys.map(currency).filter(Boolean);
    return new Set(currencies).size <= 1;
  };

  const ms: any = {};
  const metricKeys = new Set<string>();
  ALL_SECTIONS.forEach((section) => section.metrics.forEach((metric) => metricKeys.add(metric.key)));
  // Revenue that cannot be the total hides the revenue-based ratios of its period (F2).
  const revenueIssue = (periodKey: any, g: Get = gv) =>
    compatible('revenue', 'netIncome', 'grossProfit')
      ? revenueCheck(g('revenue', periodKey), g('netIncome', periodKey), g('grossProfit', periodKey))
      : null;
  for (const key of metricKeys) {
    ms[key] = pK.map((periodKey) => {
      const point: any = { label: gl(periodKey), value: gv(key, periodKey), periodKey };
      // where the number comes from (F16): concept, form, filing and accession of the fact, for the cell's tooltip
      const src = periodKey === TTM_KEY ? undefined : provenanceOf(rowAt(key, periodKey));
      if (src && point.value != null) point.src = src;
      const derived = derivedKind(rowAt(key, periodKey));
      if (derived) point.derived = derived;
      if (key === 'revenue') {
        const row = rowAt('revenue', periodKey);
        point.warn = { check: revenueIssue(periodKey), otherTags: row?._otherTags || [] };
        if (!point.warn.check && !point.warn.otherTags.length) delete point.warn;
      }
      return point;
    });
  }

  const computedSource: Record<string, MetricSource> = {};
  const computedCurrency = (key: string): string | null => {
    switch (key) {
      case 'fcf':
      case 'fcfPerShare':
        return compatible('ocf', 'capex') ? currency('ocf') || currency('capex') : null;
      case 'revenuePerShare':
        return currency('revenue');
      case 'ebitda':
        return compatible('operatingIncome', 'depreciation') ? currency('operatingIncome') || currency('depreciation') : null;
      case 'fcfAfterSbc':
        return compatible('ocf', 'capex', 'sbc') ? currency('ocf') || currency('capex') : null;
      case 'netDebt':
        return compatible('cash', 'equity') ? currency('equity') || currency('cash') : null;
      case 'ffo':
      case 'ffoPerShare':
        return compatible('netIncome', 'depreciation', 'gainOnSaleOfRealEstate') ? currency('netIncome') : null;
      default:
        return null;
    }
  };

  /** the cells of a computed row over `keys`, its inputs read by `g` (the columns, or the TTM line of Q mode charts) */
  const cs = (key: string, keys: string[] = pK, g: Get = gv) => {
    computedSource[key] = {
      secUnit: null,
      currency: computedCurrency(key),
    };
    return keys.map((periodKey) => {
      const rev = revenueIssue(periodKey, g) ? null : g('revenue', periodKey),
        gp = g('grossProfit', periodKey),
        ni = g('netIncome', periodKey),
        oi = g('operatingIncome', periodKey),
        ocf = g('ocf', periodKey),
        cx = g('capex', periodKey),
        eq = g('equity', periodKey),
        ast = g('assets', periodKey),
        ca = g('currentAssets', periodKey),
        cl = g('currentLiabilities', periodKey),
        shares = shareCounts.get(periodKey === TTM_KEY ? newest : periodKey),
        sh = shares?.count;
      let value: any;
      // Why a ratio has no number although its inputs are tagged: the cell shows n/m (F4, F11, F15, F17).
      let nm: NotMeaningful | 'shareCount' | Metric['nm'] | undefined;
      const shareCountIssue = () => {
        if (shares?.issue) nm = 'shareCount';
      };
      const use = (metric: Metric) => {
        value = metric.value;
        nm = metric.nm;
      };
      const none: Metric = { value: null };
      if (financial && BANK_NM.has(key)) return { label: gl(periodKey), value: null, periodKey, nm: financial };
      switch (key) {
        case 'grossMargin':
          value = compatible('grossProfit', 'revenue') && gp != null && rev ? (gp / rev) * 100 : null;
          break;
        case 'netMargin':
          value = compatible('netIncome', 'revenue') && ni != null && rev ? (ni / rev) * 100 : null;
          break;
        case 'opMargin':
          value = compatible('operatingIncome', 'revenue') && oi != null && rev ? (oi / rev) * 100 : null;
          break;
        case 'fcf':
          value = compatible('ocf', 'capex') && ocf != null && cx != null ? ocf - cx : null;
          break;
        // Q mode: net income of the trailing twelve months over the average balance of the year (F6), the label says TTM;
        // Y mode: the net income of the year over the average of its opening and closing balance, the label says avg.
        // Both are n/m when equity is <= 0 at either end (ABBV FY2025 3,325 to -3,270 would give 15,367%)
        case 'roe': {
          if (mode === 'Y' || mode === 'Q') {
            const close = balanceKey(periodKey);
            const opening = close ? earlierKey(close) : undefined;
            const income = mode === 'Q' ? trailing('netIncome', periodKey) : ni;
            const closing = close ? raw('equity', close) : null;
            const roe = compatible('netIncome', 'equity') ? overAverageEquity(income, opening ? raw('equity', opening) : null, closing) : none;
            use(percentOf(roe));
            break;
          }
          const roe = compatible('netIncome', 'equity') ? equityRatio(ni, eq) : { value: null };
          value = roe.value == null ? null : roe.value * 100;
          nm = roe.nm;
          break;
        }
        case 'roa': {
          const [income, base] =
            mode === 'Q' ? [trailing('netIncome', periodKey), averageAt('assets', periodKey)] : mode === 'Y' ? [ni, averageAt('assets', periodKey)] : [ni, ast];
          value = compatible('netIncome', 'assets') && income != null && base ? (income / base) * 100 : null;
          break;
        }
        case 'debtToEquity': {
          const currenciesMatch = compatible('longTermDebt', 'shortTermDebt', 'equity');
          const debt = debtAt(debtParts, periodKey, currency('equity'), ticker);
          const ratio = currenciesMatch && debt ? equityRatio(debt, eq) : { value: null };
          value = ratio.value;
          nm = ratio.nm;
          break;
        }
        case 'currentRatio':
          value = compatible('currentAssets', 'currentLiabilities') && ca != null && cl ? ca / cl : null;
          break;
        case 'revenuePerShare':
          value = rev != null && sh ? rev / sh : null;
          if (rev != null) shareCountIssue();
          break;
        case 'fcfPerShare': {
          const fcf = compatible('ocf', 'capex') && ocf != null && cx != null ? ocf - cx : null;
          value = fcf != null && sh ? fcf / sh : null;
          if (fcf != null) shareCountIssue();
          break;
        }
        // F15 core metrics (app/metrics.ts): growth on the same period a year earlier, CAGR on the twelve months
        case 'revenueGrowth': {
          const before = earlierKey(periodKey);
          use(percentOf(revenueIssue(periodKey) || (before && revenueIssue(before)) ? none : yoy('revenue', periodKey)));
          break;
        }
        case 'netIncomeGrowth':
          use(percentOf(yoy('netIncome', periodKey)));
          break;
        case 'revenueCagr3':
        case 'revenueCagr5':
          use(percentOf(revenueIssue(periodKey) ? none : cagrAt('revenue', periodKey, key === 'revenueCagr3' ? 3 : 5)));
          break;
        case 'netIncomeCagr3':
        case 'netIncomeCagr5':
          use(percentOf(cagrAt('netIncome', periodKey, key === 'netIncomeCagr3' ? 3 : 5)));
          break;
        case 'ebitda':
          value = compatible('operatingIncome', 'depreciation') ? plus(oi, g('depreciation', periodKey)) : null;
          break;
        case 'interestCoverage':
          use(compatible('operatingIncome', 'interestExpense') ? over(oi, g('interestExpense', periodKey), 'noInterest') : none);
          break;
        case 'fcfMargin':
          use(percentOf(compatible('ocf', 'capex', 'revenue') ? over(minus(ocf, cx), rev, 'negativeRevenue') : none));
          break;
        case 'cashConversion':
          use(compatible('ocf', 'netIncome') ? over(ocf, ni, 'negativeIncome') : none);
          break;
        case 'fcfAfterSbc':
          value = compatible('ocf', 'capex', 'sbc') ? minus(minus(ocf, cx), g('sbc', periodKey)) : null;
          break;
        case 'dividendFcfPayout':
          use(percentOf(compatible('dividendsPaid', 'ocf', 'capex') ? over(g('dividendsPaid', periodKey), minus(ocf, cx), 'negativeFcf') : none));
          break;
        case 'earningsPayout':
          use(percentOf(compatible('dividendsPaid', 'netIncome') ? over(g('dividendsPaid', periodKey), ni, 'negativeIncome') : none));
          break;
        case 'dividendCashGrowth':
          use(percentOf(yoy('dividendsPaid', periodKey)));
          break;
        case 'dividendFfoPayout': {
          const dna = g('depreciation', periodKey) ?? (compatible('netIncome', 'realEstateDepreciation') ? g('realEstateDepreciation', periodKey) : null);
          const ffo = industry.kind === 'reit' && compatible('dividendsPaid', 'netIncome') && (g('depreciation', periodKey) == null || compatible('dividendsPaid', 'depreciation'))
            ? ffoOf(ni, dna, g('gainOnSaleOfRealEstate', periodKey)) : null;
          use(percentOf(over(g('dividendsPaid', periodKey), ffo, 'negativeFfo')));
          break;
        }
        case 'payoutFcf': {
          const paid = shareholderReturn(g('dividendsPaid', periodKey), g('shareRepurchase', periodKey));
          use(percentOf(compatible('ocf', 'capex', 'dividendsPaid', 'shareRepurchase') ? over(paid, minus(ocf, cx), 'negativeFcf') : none));
          break;
        }
        case 'netDebt':
          value = netDebtAt(periodKey);
          break;
        // a balance against a flow: Q mode sets the balance at the column against the twelve months to it (TTM)
        case 'netDebtToEbitda': {
          const ebitda = plus(twelve('operatingIncome', periodKey), twelve('depreciation', periodKey));
          use(compatible('operatingIncome', 'depreciation') ? over(netDebtAt(balanceKey(periodKey)), ebitda, 'negativeEbitda') : none);
          break;
        }
        case 'dso': {
          const at = balanceKey(periodKey);
          const ok = compatible('receivables', 'revenue') && !revenueIssue(periodKey);
          use(ok && at ? daysOf(raw('receivables', at), twelve('revenue', periodKey), 365, 'negativeRevenue') : none);
          break;
        }
        case 'dio':
        case 'dpo': {
          const at = balanceKey(periodKey);
          const part = key === 'dio' ? 'inventory' : 'payables';
          use(compatible(part, 'costOfRevenue') && at ? daysOf(raw(part, at), twelve('costOfRevenue', periodKey), 365, 'negativeCost') : none);
          break;
        }
        case 'dilution':
          use(percentOf(yoy('dilutedShares', periodKey, shareGrowth)));
          break;
        // the industry statements (F17, app/statements.ts INDUSTRY_SECTIONS)
        case 'efficiencyRatio':
          use(percentOf(compatible('noninterestExpense', 'revenue') ? over(g('noninterestExpense', periodKey), rev, 'negativeRevenue') : none));
          break;
        case 'loansToDeposits':
          use(percentOf(compatible('loans', 'deposits') ? over(g('loans', periodKey), g('deposits', periodKey), 'noDeposits') : none));
          break;
        case 'lossRatio':
          use(percentOf(compatible('benefitsAndClaims', 'premiumsEarned') ? over(g('benefitsAndClaims', periodKey), g('premiumsEarned', periodKey), 'noPremiums') : none));
          break;
        // D&A of the income statement (real estate depreciation and the amortization of lease intangibles, what the
        // reported FFO adds back: O FY2024 2,396), else the Schedule III depreciation of real estate (annual only: 1,508)
        case 'ffo':
        case 'ffoPerShare': {
          const dna = g('depreciation', periodKey) ?? (compatible('netIncome', 'realEstateDepreciation') ? g('realEstateDepreciation', periodKey) : null);
          const ffo = compatible('netIncome', 'depreciation', 'gainOnSaleOfRealEstate') ? ffoOf(ni, dna, g('gainOnSaleOfRealEstate', periodKey)) : null;
          if (key === 'ffo') value = ffo;
          else {
            value = ffo != null && sh ? ffo / sh : null;
            if (ffo != null) shareCountIssue();
          }
          break;
        }
        default:
          value = null;
      }
      return nm ? { label: gl(periodKey), value, periodKey, nm } : { label: gl(periodKey), value, periodKey };
    });
  };

  const cS: any = {};
  ALL_SECTIONS.forEach((section) =>
    (section.computed || []).forEach((computed) => {
      if (!(computed.key in cS)) cS[computed.key] = cs(computed.key);
    }),
  );
  // the TTM line of Q mode charts: the flows summed over the 4 quarters to each quarter (none where one is missing), the
  // balances as they are; a TTM_LINE_ROWS row computed again from those
  const ttmSeries: Record<string, Point[]> = {};
  if (mode === 'Q') {
    const ttmGet: Get = (key, periodKey) => (FLOW_KEYS.has(key) ? ttmAt(key, periodKey) : raw(key, periodKey));
    for (const key of metricKeys) ttmSeries[key] = quarterKeys.map((periodKey) => ({ label: gl(periodKey), value: ttmGet(key, periodKey) ?? null, periodKey }));
    for (const key of Object.keys(cS)) {
      ttmSeries[key] = TTM_LINE_ROWS.has(key) ? cs(key, quarterKeys, ttmGet) : cS[key].filter((point: Point) => isQuarterKey(point.periodKey));
    }
  }
  return {
    metricSeries: ms,
    computedSeries: cS,
    metricSource: source,
    computedSource,
    reporting: inspectReporting(facts, allE),
    primaryCurrency,
    preferUsd,
    periodKeys: pK,
    getLabel: gl,
    industry,
    ttmSeries,
  };
}
