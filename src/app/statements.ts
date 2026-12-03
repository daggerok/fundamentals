/// <reference lib="esnext" />
// The four statement sections of the dashboard and their rows (moved out of main.tsx, UI review U34 step 1): the
// reported metrics, the computed ones, their unit kind (ui/format.ts) and the section colours. Pure data, no React

/** `unit`: the unit kind of ui/format.ts formatValue ($M, $, %, x, #M, d) */
export type MetricDef = { key: string; label: string; unit: string; raw?: boolean };
export type SectionDef = {
  titleKey: string;
  title: string;
  color: string;
  hc: string;
  hcL: string;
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
    hc: 'from-emerald-900/30 to-teal-900/20',
    hcL: 'from-emerald-50 to-teal-50',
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
    hc: 'from-blue-900/30 to-cyan-900/20',
    hcL: 'from-blue-50 to-cyan-50',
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
      { key: 'payoutFcf', label: 'Payout / FCF', unit: '%' },
    ],
  },
  {
    titleKey: 'section.balance',
    title: '🏦 Balance Sheet',
    color: 'purple',
    hc: 'from-purple-900/30 to-pink-900/20',
    hcL: 'from-purple-50 to-pink-50',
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
    hc: 'from-amber-900/30 to-orange-900/20',
    hcL: 'from-amber-50 to-orange-50',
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

/** Rows of the flow sections: the TTM column sums them. */
export const FLOW_KEYS = new Set(SEC.filter((section) => section.flow).flatMap((section) => section.metrics.map((metric) => metric.key)));
/** Return ratios that Q mode builds on the trailing twelve months and average balances (F6); margins stay per quarter. */
export const TTM_RATIOS = new Set(['roe', 'roa']);
