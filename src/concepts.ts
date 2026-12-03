// Which SEC concepts each dashboard row reads, and the rules that choose between them.
// scripts/fundamentals-data.py KEEP_CONCEPTS keeps exactly these concepts and PART_CON in the
// static cache (src/concepts-parity.test.ts checks it).
import {
  type CurrencyPreference,
  type DataMode,
  type ExtractedFact,
  type ExtractOptions,
  extractMetric,
  impliedShares,
  type PerShareCount,
  perShareCount,
  type ShareCheck,
  sharesAgree,
  totalDebt,
  withAmortization,
  withBankRevenue,
  withGrossProfitFallback,
  withParentNetIncome,
  withSignConsensus,
} from './data-utils';

export const CON: Record<string, string[]> = {
  revenue: [
    'RevenueFromContractWithCustomerExcludingAssessedTax',
    'Revenues',
    // Banks: total revenue net of interest expense
    'RevenuesNetOfInterestExpense',
    'SalesRevenueNet',
    'SalesRevenueGoodsNet',
    'RevenueFromContractWithCustomerIncludingAssessedTax',
    // IFRS (TSM, ASML, etc — 20-F)
    'Revenue',
    'Sales',
  ],
  costOfRevenue: [
    'CostOfGoodsAndServicesSold',
    'CostOfRevenue',
    'CostOfGoodsSold',
    'CostOfSales',
  ],
  grossProfit: ['GrossProfit'],
  operatingIncome: [
    'OperatingIncomeLoss',
    // IFRS
    'OperatingProfitLoss',
    'ProfitLossFromOperatingActivities',
    'OperatingIncome',
  ],
  // Without NetIncomeLoss neither alias is the net income attributable to the parent:
  // "available to common" is after preferred dividends (OXY FY2024 2,364 vs ProfitLoss 3,078),
  // ProfitLoss includes noncontrolling interests (IBKR FY2025 4,357 vs 984 attributable, FCX
  // 4,152 vs 2,204). The second error is larger and more common, so "available to common" stays
  // before ProfitLoss; extractRows replaces both with ProfitLoss minus
  // NetIncomeLossAttributableToNoncontrollingInterest where that is tagged (withParentNetIncome).
  netIncome: [
    'NetIncomeLoss',
    'NetIncomeLossAvailableToCommonStockholdersBasic',
    'ProfitLoss',
  ],
  // One kind of EPS per row, no fallback from diluted to basic or back
  epsDiluted: [
    'EarningsPerShareDiluted',
    // IFRS
    'DilutedEarningsLossPerShare',
    // One number for both kinds (no dilutive securities)
    'EarningsPerShareBasicAndDiluted',
  ],
  epsBasic: [
    'EarningsPerShareBasic',
    // IFRS
    'BasicEarningsLossPerShare',
    'EarningsPerShareBasicAndDiluted',
  ],
  ocf: [
    'NetCashProvidedByUsedInOperatingActivities',
    'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations',
    // IFRS
    'CashFlowsFromUsedInOperatingActivities',
    'NetCashFlowsFromUsedInOperatingActivities',
    'CashGeneratedFromOperatingActivities',
  ],
  // Absolute amounts (metricOptions): some filers tag the payment negative
  capex: [
    'PaymentsToAcquirePropertyPlantAndEquipment',
    'PaymentsForCapitalImprovements',
    // PP&E and intangibles together (the Stocks tag map), then a PP&E line of its own
    'PaymentsToAcquireProductiveAssets',
    'PaymentsToAcquireOtherPropertyPlantAndEquipment',
    // IFRS
    'PurchaseOfPropertyPlantAndEquipment',
    'PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities',
  ],
  // The widest tag first: Depreciation alone leaves out amortization (IDR, SCHW); extractRows adds
  // AmortizationOfIntangibleAssets to Depreciation where both are tagged (withAmortization)
  depreciation: [
    'DepreciationDepletionAndAmortization',
    'DepreciationAndAmortization',
    'DepreciationAmortizationAndAccretionNet',
    'DepreciationAmortizationAndOther',
    'Depreciation',
    // IFRS
    'DepreciationAndAmortisationExpense',
    'DepreciationExpense',
    'AmortisationExpense',
  ],
  dividendsPaid: [
    'PaymentsOfDividends',
    'PaymentsOfDividendsCommonStock',
    // IFRS
    'DividendsPaid',
    'DividendsPaidClassifiedAsFinancingActivities',
  ],
  shareRepurchase: [
    'PaymentsForRepurchaseOfCommonStock',
    'PaymentsForRepurchaseOfEquity',
    // IFRS
    'PaymentsToAcquireOwnEquity',
  ],
  assets: ['Assets'],
  currentAssets: ['AssetsCurrent', 'CurrentAssets'],
  liabilities: ['Liabilities'],
  currentLiabilities: ['LiabilitiesCurrent', 'CurrentLiabilities'],
  equity: [
    'StockholdersEquity',
    'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest',
    // IFRS
    'Equity',
    'EquityAttributableToOwnersOfParent',
  ],
  cash: [
    'CashAndCashEquivalentsAtCarryingValue',
    'CashCashEquivalentsAndShortTermInvestments',
    'CashAndCashEquivalents',
  ],
  // DebtCurrent = short-term borrowings + current maturities of long-term debt
  shortTermDebt: [
    'DebtCurrent',
    'ShortTermBorrowings',
    'LongTermDebtCurrent',
    'CommercialPaper',
    'ShorttermBorrowings',
    // with finance leases
    'LongTermDebtAndCapitalLeaseObligationsCurrent',
  ],
  // LongTermDebt includes the current maturities, so the noncurrent part comes first
  longTermDebt: [
    'LongTermDebtNoncurrent',
    'LongTermDebt',
    'LongtermBorrowings',
    // noncurrent, with finance leases
    'LongTermDebtAndCapitalLeaseObligations',
  ],
  inventory: ['InventoryNet', 'Inventories'],
  receivables: [
    'AccountsReceivableNetCurrent',
    'AccountsReceivableNet',
    'TradeAndOtherCurrentReceivables',
    'CurrentTradeReceivables',
  ],
  payables: [
    'AccountsPayableCurrent',
    'TradeAndOtherCurrentPayables',
    'TradeAndOtherCurrentPayablesToTradeSuppliers',
  ],
  goodwill: ['Goodwill'],
  intangibles: ['IntangibleAssetsNetExcludingGoodwill', 'IntangibleAssetsOtherThanGoodwill'],
  ppe: ['PropertyPlantAndEquipmentNet', 'PropertyPlantAndEquipment'],
  sharesOut: [
    'CommonStockSharesOutstanding',
    'WeightedAverageNumberOfShareOutstandingBasicAndDiluted',
    'WeightedAverageNumberOfDilutedSharesOutstanding',
    'WeightedAverageShares',
    'AdjustedWeightedAverageShares',
  ],
  rnd: ['ResearchAndDevelopmentExpense', 'ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost'],
  sga: ['SellingGeneralAndAdministrativeExpense'],
};

/**
 * Concepts that are not rows of their own. The rules of extractRows and totalDebt read them, the
 * last group is kept in the cache for rows to come (F15: SBC-adjusted FCF, interest coverage).
 */
export const PART_CON: Record<string, string[]> = {
  profitLoss: ['ProfitLoss'],
  noncontrollingNetIncome: ['NetIncomeLossAttributableToNoncontrollingInterest'],
  netInterestIncome: ['InterestIncomeExpenseNet'],
  noninterestIncome: ['NoninterestIncome'],
  amortization: ['AmortizationOfIntangibleAssets'],
  debt: ['DebtLongtermAndShorttermCombinedAmount', 'NotesPayable', 'SeniorNotes', 'UnsecuredDebt', 'SecuredDebt', 'LineOfCredit'],
  notReadYet: ['ShareBasedCompensation', 'InterestExpense'],
};

/** Every concept the static cache keeps (KEEP_CONCEPTS of scripts/fundamentals-data.py). */
export const KEPT_CONCEPTS: string[] = [...new Set([...Object.values(CON), ...Object.values(PART_CON)].flat())].sort();

/**
 * Revenue concepts of one filing compete as totals (`maxOf`).
 * RevenueFromContractWithCustomerIncludingAssessedTax stays out: it adds excise taxes
 * (PM, STZ report net revenues without them), so it is used only when nothing else is tagged.
 */
export const REVENUE_TOTALS = CON.revenue.filter(
  (concept) => concept !== 'RevenueFromContractWithCustomerIncludingAssessedTax',
);

/**
 * The reported total revenue when the newest filing tags it, even if another alias is larger:
 * MA FY2019 Revenues 16,883 vs 24,980 gross revenue before rebates under the contract tag.
 * Without it the largest alias of the filing is the total (ALLY: fee revenue under the contract
 * tag, the total under Revenues).
 */
export const REVENUE_TOTAL_FIRST = ['Revenues', 'RevenuesNetOfInterestExpense', 'Revenue'];

/**
 * Filers whose Revenues tag is a part, not the total: BLK tags Revenues 11,061 for FY2022 while
 * its reported total revenue 17,873 is under the contract tag.
 */
export const REVENUE_TOTAL_BY_TICKER: Record<string, string[]> = {
  BLK: ['RevenueFromContractWithCustomerExcludingAssessedTax'],
};

/**
 * Filers whose ProfitLoss is already the net income attributable to the parent although they tag a
 * minority interest: MA FY2020 ProfitLoss 6,411 is its reported net income, minus the -73 minority
 * interest tag would give 6,484.
 */
export const PROFIT_LOSS_IS_PARENT = new Set(['MA']);

/**
 * Filers whose DebtCurrent is not the current debt of the balance sheet: CVX tags DebtCurrent before
 * the part it reclassifies to long-term debt (FY2024 12,656, of which 8,250 is also in
 * LongTermDebtAndCapitalLeaseObligations 20,135); its balance sheet short-term debt 4,406 is
 * ShortTermBorrowings, and 20,135 + 4,406 = 24,541 is the total debt of its 10-K.
 */
export const DEBT_CURRENT_BY_TICKER: Record<string, string> = {
  CVX: 'ShortTermBorrowings',
};

/** CapEx aliases that only fill a period the first ones leave empty (see ExtractOptions.fallbackOnly). */
const CAPEX_FALLBACK = ['PaymentsToAcquireProductiveAssets', 'PaymentsToAcquireOtherPropertyPlantAndEquipment'];

/** How extractMetric chooses between the concepts of one row. */
export function metricOptions(key: string, ticker?: string | null): ExtractOptions {
  if (key === 'capex') return { absolute: true, fallbackOnly: CAPEX_FALLBACK };
  if (key !== 'revenue') return {};
  return {
    maxOf: REVENUE_TOTALS,
    totalFirst: REVENUE_TOTAL_BY_TICKER[String(ticker || '').toUpperCase()] || REVENUE_TOTAL_FIRST,
  };
}

/**
 * Every dashboard row of one company. Rules on top of the concept order, each a no-op when its
 * part is not tagged: net income attributable to the parent from ProfitLoss minus minority
 * interest, bank revenue from net interest and noninterest income, D&A from depreciation plus
 * amortization, and gross profit as revenue minus cost.
 */
export function extractRows(
  facts: any,
  mode: DataMode,
  preference: CurrencyPreference,
  ticker?: string | null,
): Record<string, ExtractedFact[]> {
  const rows: Record<string, ExtractedFact[]> = {};
  for (const [key, concepts] of Object.entries(CON)) {
    rows[key] = extractMetric(facts, concepts, mode, preference, metricOptions(key, ticker));
  }
  const part = (key: string) => extractMetric(facts, PART_CON[key], mode, preference);
  if (!PROFIT_LOSS_IS_PARENT.has(String(ticker || '').toUpperCase())) {
    const minority = withSignConsensus(part('noncontrollingNetIncome'), facts);
    rows.netIncome = withParentNetIncome(rows.netIncome, part('profitLoss'), minority);
  }
  rows.revenue = withBankRevenue(rows.revenue, part('netInterestIncome'), part('noninterestIncome'), REVENUE_TOTAL_FIRST);
  rows.depreciation = withAmortization(rows.depreciation, part('amortization'));
  rows.grossProfit = withGrossProfitFallback(rows.grossProfit, rows.revenue, rows.costOfRevenue);
  return rows;
}

/** Debt concepts read one by one: totalDebt() combines them without double counting. */
export const DEBT_PARTS = [...CON.longTermDebt, ...CON.shortTermDebt, ...PART_CON.debt];

/** Each concept extracted on its own (no fallback between them), keyed by concept. */
export function extractParts(
  facts: any,
  concepts: string[],
  mode: DataMode,
  preference: CurrencyPreference,
): Record<string, ExtractedFact[]> {
  const parts: Record<string, ExtractedFact[]> = {};
  for (const concept of concepts) parts[concept] = extractMetric(facts, [concept], mode, preference);
  return parts;
}

/** Total debt of one period in the given currency (parts in another currency do not count). */
export function debtAt(
  parts: Record<string, ExtractedFact[]>,
  periodKey: string,
  currency: string | null,
  ticker?: string | null,
): number | null {
  const currentDebt = DEBT_CURRENT_BY_TICKER[String(ticker || '').toUpperCase()];
  return totalDebt((tagged) => {
    const concept = tagged === 'DebtCurrent' && currentDebt ? currentDebt : tagged;
    const row = parts[concept]?.find((part) => part._periodKey === periodKey);
    return typeof row?.val === 'number' && row._currency === currency ? row.val : undefined;
  });
}

/**
 * The share count each period's per-share values divide by (perShareCount): the shown
 * Shares Outstanding when net income / EPS agrees with it, another tagged count of the period
 * that agrees, or none. `shareParts` holds every CON.sharesOut concept on its own.
 */
export function perShareCounts(
  rows: Record<string, ExtractedFact[]>,
  shareParts: Record<string, ExtractedFact[]>,
): Map<string, PerShareCount> {
  const byKey = (list: ExtractedFact[] | undefined) => new Map((list || []).map((row) => [row._periodKey, row]));
  const netIncome = byKey(rows.netIncome);
  const diluted = byKey(rows.epsDiluted);
  const basic = byKey(rows.epsBasic);
  const parts = CON.sharesOut.map((concept) => byKey(shareParts[concept]));
  const shares = [...(rows.sharesOut || [])].sort((a, b) => a._periodKey.localeCompare(b._periodKey));

  const checksOf = (periodKey: string): ShareCheck[] => {
    const ni = netIncome.get(periodKey);
    return [diluted.get(periodKey), basic.get(periodKey)]
      .filter((eps) => ni && eps && eps._currency === ni._currency)
      .map((eps) => impliedShares(ni!.val, eps!.val))
      .filter((check): check is ShareCheck => check !== null);
  };
  const consistent = (row: ExtractedFact | undefined) =>
    row && typeof row.val === 'number' && sharesAgree(row.val, checksOf(row._periodKey)) ? row.val : undefined;

  const counts = new Map<string, PerShareCount>();
  shares.forEach((row, index) => {
    if (typeof row.val !== 'number') return;
    const others = parts
      .map((part) => part.get(row._periodKey))
      .filter((other): other is ExtractedFact => typeof other?.val === 'number' && other._concept !== row._concept)
      .map((other) => ({ val: other.val as number, concept: other._concept }));
    const neighbours = [consistent(shares[index - 1]), consistent(shares[index + 1])].filter(
      (count): count is number => count !== undefined,
    );
    counts.set(row._periodKey, perShareCount({ val: row.val, concept: row._concept }, others, checksOf(row._periodKey), neighbours));
  });
  return counts;
}
