/// <reference lib="esnext" />
// The four statement sections of the dashboard and their rows (moved out of main.tsx, UI review U34 step 1): the
// reported metrics, the computed ones, their unit kind (ui/format.ts) and the section colours; and the same four sections
// for a bank, an insurer and a REIT (financial review F17, UI review step 3). Pure data, no React
import type { Industry } from './industry';

/** `unit`: the unit kind of ui/format.ts formatValue ($M, $, %, x, #M, d) */
export type MetricDef = { key: string; label: string; unit: string; raw?: boolean };
export type SectionDef = {
  titleKey: string;
  title: string;
  color: string;
  /** Amounts over a period (income statement, cash flow): Q mode sums the last 4 quarters of them in the TTM column. */
  flow?: boolean;
  metrics: MetricDef[];
  computed?: MetricDef[];
};

export const SEC: SectionDef[] = [
  {
    titleKey: 'section.income',
    title: '📊 Income Statement',
    color: 'emerald',
    flow: true,
    metrics: [
      { key: 'revenue', label: 'Revenue', unit: '$M' },
      { key: 'costOfRevenue', label: 'Cost of Revenue', unit: '$M' },
      { key: 'grossProfit', label: 'Gross Profit', unit: '$M' },
      { key: 'rnd', label: 'R&D Expense', unit: '$M' },
      { key: 'sga', label: 'SG&A Expense', unit: '$M' },
      { key: 'operatingIncome', label: 'Operating Income', unit: '$M' },
      { key: 'interestExpense', label: 'Interest Expense', unit: '$M' },
      { key: 'netIncome', label: 'Net Income', unit: '$M' },
      { key: 'epsDiluted', label: 'EPS diluted', unit: '$', raw: true },
      { key: 'epsBasic', label: 'EPS basic', unit: '$', raw: true },
    ],
    computed: [
      { key: 'grossMargin', label: 'Gross Margin', unit: '%' },
      { key: 'netMargin', label: 'Net Margin', unit: '%' },
      { key: 'opMargin', label: 'Operating Margin', unit: '%' },
      { key: 'revenueGrowth', label: 'Revenue YoY', unit: '%' },
      { key: 'netIncomeGrowth', label: 'Net Income YoY', unit: '%' },
      { key: 'revenueCagr3', label: 'Revenue CAGR 3Y', unit: '%' },
      { key: 'revenueCagr5', label: 'Revenue CAGR 5Y', unit: '%' },
      { key: 'netIncomeCagr3', label: 'Net Income CAGR 3Y', unit: '%' },
      { key: 'netIncomeCagr5', label: 'Net Income CAGR 5Y', unit: '%' },
      { key: 'ebitda', label: 'EBITDA', unit: '$M' },
      { key: 'interestCoverage', label: 'Interest Coverage', unit: 'x' },
    ],
  },
  {
    titleKey: 'section.cash',
    title: '💰 Cash Flow',
    color: 'blue',
    flow: true,
    metrics: [
      { key: 'ocf', label: 'Operating CF', unit: '$M' },
      { key: 'capex', label: 'CapEx', unit: '$M' },
      { key: 'depreciation', label: 'D&A', unit: '$M' },
      { key: 'sbc', label: 'Stock-based Comp.', unit: '$M' },
      { key: 'dividendsPaid', label: 'Dividends Paid', unit: '$M' },
      { key: 'shareRepurchase', label: 'Share Buybacks', unit: '$M' },
    ],
    computed: [
      { key: 'fcf', label: 'Free Cash Flow', unit: '$M' },
      { key: 'fcfMargin', label: 'FCF Margin', unit: '%' },
      { key: 'cashConversion', label: 'Cash Conversion', unit: 'x' },
      { key: 'fcfAfterSbc', label: 'FCF minus SBC', unit: '$M' },
      { key: 'payoutFcf', label: 'Total Payout / FCF', unit: '%' },
    ],
  },
  {
    titleKey: 'section.balance',
    title: '🏦 Balance Sheet',
    color: 'purple',
    metrics: [
      { key: 'assets', label: 'Total Assets', unit: '$M' },
      { key: 'currentAssets', label: 'Current Assets', unit: '$M' },
      { key: 'cash', label: 'Cash & Equiv.', unit: '$M' },
      { key: 'receivables', label: 'Receivables', unit: '$M' },
      { key: 'inventory', label: 'Inventory', unit: '$M' },
      { key: 'ppe', label: 'PP&E', unit: '$M' },
      { key: 'goodwill', label: 'Goodwill', unit: '$M' },
      { key: 'intangibles', label: 'Intangibles', unit: '$M' },
      { key: 'liabilities', label: 'Total Liabilities', unit: '$M' },
      { key: 'currentLiabilities', label: 'Current Liabilities', unit: '$M' },
      { key: 'payables', label: 'Accounts Payable', unit: '$M' },
      { key: 'shortTermDebt', label: 'Short-term Debt', unit: '$M' },
      { key: 'longTermDebt', label: 'Long-term Debt', unit: '$M' },
      { key: 'equity', label: 'Equity', unit: '$M' },
    ],
    computed: [
      { key: 'roe', label: 'ROE', unit: '%' },
      { key: 'roa', label: 'ROA', unit: '%' },
      { key: 'debtToEquity', label: 'Debt/Equity', unit: 'x' },
      { key: 'currentRatio', label: 'Current Ratio', unit: 'x' },
      { key: 'netDebt', label: 'Net Debt', unit: '$M' },
      { key: 'netDebtToEbitda', label: 'Net Debt/EBITDA', unit: 'x' },
      { key: 'dso', label: 'DSO, days', unit: 'd' },
      { key: 'dio', label: 'DIO, days', unit: 'd' },
      { key: 'dpo', label: 'DPO, days', unit: 'd' },
    ],
  },
  {
    titleKey: 'section.pershare',
    title: '📈 Per Share & Other',
    color: 'amber',
    metrics: [
      { key: 'sharesOut', label: 'Shares Outstanding', unit: '#M' },
      { key: 'dilutedShares', label: 'Diluted Shares (weighted)', unit: '#M' },
    ],
    computed: [
      { key: 'revenuePerShare', label: 'Revenue/Share', unit: '$' },
      { key: 'fcfPerShare', label: 'FCF/Share', unit: '$' },
      { key: 'dilution', label: 'Share Dilution YoY', unit: '%' },
    ],
  },
];

/** The rows only the industry statements have (concepts.ts INDUSTRY_ROWS and the ratios of app/process.ts). */
export const INDUSTRY_ROWS_DEFS: MetricDef[] = [
  // banks
  { key: 'netInterestIncome', label: 'Net Interest Income', unit: '$M' },
  { key: 'noninterestIncome', label: 'Noninterest Income', unit: '$M' },
  { key: 'provisionForCreditLosses', label: 'Provision for Credit Losses', unit: '$M' },
  { key: 'noninterestExpense', label: 'Noninterest Expense', unit: '$M' },
  { key: 'efficiencyRatio', label: 'Efficiency Ratio', unit: '%' },
  { key: 'loans', label: 'Loans', unit: '$M' },
  { key: 'deposits', label: 'Deposits', unit: '$M' },
  { key: 'loansToDeposits', label: 'Loans/Deposits', unit: '%' },
  // insurers
  { key: 'premiumsEarned', label: 'Premiums Earned', unit: '$M' },
  { key: 'netInvestmentIncome', label: 'Net Investment Income', unit: '$M' },
  { key: 'benefitsAndClaims', label: 'Benefits and Claims', unit: '$M' },
  { key: 'benefitsLossesAndExpenses', label: 'Benefits, Losses and Expenses', unit: '$M' },
  { key: 'lossRatio', label: 'Loss Ratio (approx.)', unit: '%' },
  // REITs
  { key: 'gainOnSaleOfRealEstate', label: 'Gains on Sale of Real Estate', unit: '$M' },
  { key: 'ffo', label: 'FFO (approx.)', unit: '$M' },
  { key: 'ffoPerShare', label: 'FFO/Share (approx.)', unit: '$' },
  { key: 'realEstateAssets', label: 'Real Estate, net', unit: '$M' },
];

/**
 * Dividend-focused view: deliberately repeats relevant statement facts so a reader can assess
 * the distribution beside its funding, earnings, debt-service burden and share-count context.
 * It is an issuer-reported cash-flow view, not a payment calendar or a market-yield series.
 */
export const DIVIDENDS_SECTION: SectionDef = {
  titleKey: 'section.dividends',
  title: '💵 Dividends',
  color: 'amber',
  metrics: [
    { key: 'dividendPerShare', label: 'Dividend per Share (reported)', unit: '$', raw: true },
    { key: 'dividendsPaid', label: 'Dividends Paid', unit: '$M' },
    { key: 'shareRepurchase', label: 'Share Buybacks', unit: '$M' },
    { key: 'ocf', label: 'Operating CF', unit: '$M' },
    { key: 'capex', label: 'CapEx', unit: '$M' },
    { key: 'netIncome', label: 'Net Income', unit: '$M' },
    { key: 'epsDiluted', label: 'EPS diluted', unit: '$', raw: true },
    { key: 'interestExpense', label: 'Interest Expense', unit: '$M' },
  ],
  computed: [
    { key: 'fcf', label: 'Free Cash Flow', unit: '$M' },
    { key: 'dividendFcfPayout', label: 'Dividend / FCF', unit: '%' },
    { key: 'earningsPayout', label: 'Dividend / Net Income', unit: '%' },
    { key: 'dividendCashGrowth', label: 'Dividend Cash Paid YoY', unit: '%' },
    { key: 'payoutFcf', label: 'Total Payout / FCF', unit: '%' },
    { key: 'dividendFfoPayout', label: 'Dividend / FFO (approx.)', unit: '%' },
    { key: 'ffo', label: 'FFO (approx.)', unit: '$M' },
    { key: 'netDebt', label: 'Net Debt', unit: '$M' },
    { key: 'netDebtToEbitda', label: 'Net Debt/EBITDA', unit: 'x' },
    { key: 'interestCoverage', label: 'Interest Coverage', unit: 'x' },
    { key: 'fcfPerShare', label: 'FCF/Share', unit: '$' },
  ],
};

const DEFS = new Map<string, MetricDef>(
  [...SEC.flatMap((section) => [...section.metrics, ...(section.computed || [])]), ...DIVIDENDS_SECTION.metrics, ...(DIVIDENDS_SECTION.computed || []), ...INDUSTRY_ROWS_DEFS].map((def) => [def.key, def]),
);

/** Industrial dividend context: leave the REIT-specific approximate FFO pair out. */
const INDUSTRIAL_DIVIDENDS_SECTION: SectionDef = {
  ...DIVIDENDS_SECTION,
  computed: DIVIDENDS_SECTION.computed!.filter((metric) => !['dividendFfoPayout', 'ffo'].includes(metric.key)),
};

/** Financial-company dividend context avoids industrial FCF; a REIT uses approximate FFO instead. */
const FINANCIAL_DIVIDENDS_SECTION: SectionDef = {
  ...DIVIDENDS_SECTION,
  metrics: DIVIDENDS_SECTION.metrics.filter((metric) => ['dividendPerShare', 'dividendsPaid', 'shareRepurchase', 'netIncome', 'epsDiluted'].includes(metric.key)),
  computed: DIVIDENDS_SECTION.computed!.filter((metric) => ['earningsPayout', 'dividendCashGrowth'].includes(metric.key)),
};
const REIT_DIVIDENDS_SECTION: SectionDef = {
  ...DIVIDENDS_SECTION,
  metrics: DIVIDENDS_SECTION.metrics.filter((metric) => ['dividendPerShare', 'dividendsPaid', 'shareRepurchase', 'ocf', 'netIncome', 'epsDiluted', 'interestExpense'].includes(metric.key)),
  computed: DIVIDENDS_SECTION.computed!.filter((metric) => ['earningsPayout', 'dividendCashGrowth', 'dividendFfoPayout', 'ffo', 'netDebt', 'netDebtToEbitda', 'interestCoverage'].includes(metric.key)),
};

/** the rows of each section of an industry by key, in the order shown: reported rows, then computed ones */
type Layout = Record<string, { metrics: string[]; computed: string[] }>;

/** the four sections of SEC (titles, colours, flow) with the rows of a layout */
function sectionsOf(layout: Layout): SectionDef[] {
  const pick = (keys: string[]) => keys.map((key) => {
    const def = DEFS.get(key);
    if (!def) throw new Error(`no row ${key}`);
    return def;
  });
  return SEC.map((section) => ({ ...section, metrics: pick(layout[section.titleKey]!.metrics), computed: pick(layout[section.titleKey]!.computed) }));
}

const GROWTH = ['revenueGrowth', 'netIncomeGrowth', 'revenueCagr3', 'revenueCagr5', 'netIncomeCagr3', 'netIncomeCagr5'];
const PER_SHARE = { metrics: ['sharesOut', 'dilutedShares'], computed: ['revenuePerShare', 'dilution'] };
// a bank's and an insurer's cash flow: no CapEx or free cash flow (their operating cash flow moves with trading assets and
// reserves), what they return to shareholders stays
const FINANCIAL_CASH = { metrics: ['ocf', 'sbc', 'dividendsPaid', 'shareRepurchase'], computed: [] };

/**
 * The sections of an industry: the industrial rows that mean nothing for it are left out (gross profit, current assets,
 * working capital days, EBITDA, free cash flow), its own rows come in. Utilities keep the industrial rows: their
 * statements read the same, only free cash flow is negative by design (the company header says so)
 */
export const INDUSTRY_SECTIONS: Record<Industry, SectionDef[]> = {
  bank: sectionsOf({
    'section.income': {
      metrics: ['revenue', 'netInterestIncome', 'noninterestIncome', 'provisionForCreditLosses', 'noninterestExpense', 'netIncome', 'epsDiluted', 'epsBasic'],
      computed: ['efficiencyRatio', 'netMargin', ...GROWTH],
    },
    'section.cash': FINANCIAL_CASH,
    'section.balance': {
      metrics: ['assets', 'cash', 'loans', 'deposits', 'goodwill', 'intangibles', 'liabilities', 'shortTermDebt', 'longTermDebt', 'equity'],
      computed: ['roe', 'roa', 'loansToDeposits'],
    },
    'section.pershare': PER_SHARE,
  }),
  insurer: sectionsOf({
    'section.income': {
      metrics: ['revenue', 'premiumsEarned', 'netInvestmentIncome', 'benefitsAndClaims', 'benefitsLossesAndExpenses', 'operatingIncome', 'netIncome', 'epsDiluted', 'epsBasic'],
      computed: ['lossRatio', 'netMargin', 'opMargin', ...GROWTH],
    },
    'section.cash': FINANCIAL_CASH,
    'section.balance': {
      metrics: ['assets', 'cash', 'goodwill', 'intangibles', 'liabilities', 'shortTermDebt', 'longTermDebt', 'equity'],
      computed: ['roe', 'roa'],
    },
    'section.pershare': PER_SHARE,
  }),
  reit: sectionsOf({
    'section.income': {
      // REITs tag their overhead as general and administrative expense, not SG&A: no such row
      metrics: ['revenue', 'operatingIncome', 'interestExpense', 'gainOnSaleOfRealEstate', 'netIncome', 'epsDiluted', 'epsBasic'],
      computed: ['ffo', 'netMargin', 'opMargin', ...GROWTH, 'ebitda', 'interestCoverage'],
    },
    // CapEx of a REIT is not its spending on property (acquisitions are), so no free cash flow either
    'section.cash': { metrics: ['ocf', 'depreciation', 'sbc', 'dividendsPaid', 'shareRepurchase'], computed: [] },
    'section.balance': {
      metrics: ['assets', 'realEstateAssets', 'cash', 'receivables', 'goodwill', 'intangibles', 'liabilities', 'shortTermDebt', 'longTermDebt', 'equity'],
      computed: ['roe', 'roa', 'debtToEquity', 'netDebt', 'netDebtToEbitda'],
    },
    'section.pershare': { metrics: PER_SHARE.metrics, computed: ['revenuePerShare', 'ffoPerShare', 'dilution'] },
  }),
  utility: SEC,
};

/** the sections a company of this industry shows; an industrial company (null) the SEC ones */
export const sectionsFor = (industry: Industry | null | undefined): SectionDef[] => {
  const dividendSection = industry === 'bank' || industry === 'insurer' ? FINANCIAL_DIVIDENDS_SECTION : industry === 'reit' ? REIT_DIVIDENDS_SECTION : INDUSTRIAL_DIVIDENDS_SECTION;
  return [...(industry ? INDUSTRY_SECTIONS[industry] : SEC), dividendSection];
};

/** every section of every industry, for the rules that need every row (TTM flows, the cell tooltip) */
export const ALL_SECTIONS: SectionDef[] = [...[SEC, ...Object.values(INDUSTRY_SECTIONS)].flat(), DIVIDENDS_SECTION];

/** the definition of a row by key and whether it is computed */
export function rowDef(key: string): { def: MetricDef; computed: boolean } | undefined {
  for (const section of ALL_SECTIONS) {
    const computed = (section.computed || []).find((c) => c.key === key);
    if (computed) return { def: computed, computed: true };
    const metric = section.metrics.find((m) => m.key === key);
    if (metric) return { def: metric, computed: false };
  }
  return undefined;
}

/** Rows of the flow sections of every industry: the TTM column sums them. */
export const FLOW_KEYS = new Set(ALL_SECTIONS.filter((section) => section.flow).flatMap((section) => section.metrics.map((metric) => metric.key)));
/**
 * Computed rows whose TTM line (Q mode charts, owner 2026-12-03: "we have this jumpings I dont like") is their own
 * formula over the flows of the last 4 quarters: margins and the other ratios of two flows (gross margin = TTM gross
 * profit / TTM revenue), flows built from flows (FCF, EBITDA, FFO) and flows per share (TTM revenue over the shares at
 * the quarter). The other computed rows keep their quarterly cells on that line: balance-sheet ratios, YoY growth and
 * CAGR, and the return and days ratios that Q mode builds on the trailing twelve months already
 */
export const TTM_LINE_ROWS = new Set([
  'grossMargin', 'netMargin', 'opMargin', 'fcf', 'ebitda', 'interestCoverage', 'fcfMargin', 'cashConversion', 'fcfAfterSbc',
  'payoutFcf', 'dividendFcfPayout', 'earningsPayout', 'dividendCashGrowth', 'dividendFfoPayout', 'efficiencyRatio', 'lossRatio', 'ffo', 'ffoPerShare', 'revenuePerShare', 'fcfPerShare',
]);
/** Return ratios that Q mode builds on the trailing twelve months and average balances (F6); margins stay per quarter. */
export const TTM_RATIOS = new Set(['roe', 'roa']);
