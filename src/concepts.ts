// Which SEC concepts each dashboard row reads, and the rules that choose between them.
// scripts/fundamentals-data.py KEEP_CONCEPTS keeps exactly these concepts and PART_CON in the
// static cache (src/concepts-parity.test.ts checks it).
import {
  ALIAS_MIN_PERIODS,
  type CurrencyPreference,
  type DataMode,
  type ExtractedFact,
  type ExtractOptions,
  extractMetric,
  fillGaps,
  impliedShares,
  isQuarterLong,
  normalizeFacts,
  type ExcludedFacts,
  type PerShareCount,
  perShareCount,
  provenAliases,
  type ShareCheck,
  sharesAgree,
  totalDebt,
  withheldQ4,
  withAmortization,
  withoutDepreciationOnly,
  withShareScale,
  withBankRevenue,
  withGrossProfitFallback,
  withParentNetIncome,
  withSignConsensus,
} from './data-utils';
import { withOneRevenueLine } from './revenue-lines';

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

/** Concepts that are not rows of their own. The rules of extractRows and totalDebt read them. */
export const PART_CON: Record<string, string[]> = {
  profitLoss: ['ProfitLoss'],
  noncontrollingNetIncome: ['NetIncomeLossAttributableToNoncontrollingInterest'],
  netInterestIncome: ['InterestIncomeExpenseNet'],
  noninterestIncome: ['NoninterestIncome'],
  amortization: ['AmortizationOfIntangibleAssets'],
  debt: ['DebtLongtermAndShorttermCombinedAmount', 'NotesPayable', 'SeniorNotes', 'UnsecuredDebt', 'SecuredDebt', 'LineOfCredit'],
  // the insurer signal of financialKind (app/metrics.ts): net premiums earned over a full year
  premiumsEarned: ['PremiumsEarnedNet'],
};

/**
 * Rows of the core metrics (F15) that make no columns: proc() reads them after the CON rows have set the columns, so a
 * period tagged only here adds none. SBC for FCF minus SBC, interest expense for the coverage, the diluted weighted
 * share count for the dilution (the counts a Q4 EPS divides by, Q4_EPS_SHARES), short-term investments for net debt.
 */
export const EXTRA_CON: Record<string, string[]> = {
  sbc: ['ShareBasedCompensation'],
  // InterestExpense first; the aliases only fill a period it leaves empty (EXTRA_OPTIONS): AAPL stops tagging
  // InterestExpense after FY2023, MSFT after FY2024. InterestExpenseOperating is the 2024 taxonomy tag
  interestExpense: ['InterestExpense', 'InterestExpenseNonoperating', 'InterestAndDebtExpense', 'InterestExpenseDebt', 'InterestExpenseOperating'],
  dilutedShares: ['WeightedAverageNumberOfDilutedSharesOutstanding', 'WeightedAverageNumberOfShareOutstandingBasicAndDiluted'],
  // the balance sheet line first, then the current marketable securities (AAPL), then the debt securities available for sale
  shortTermInvestments: ['ShortTermInvestments', 'MarketableSecuritiesCurrent', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent'],
};

/**
 * Rows of the statements by industry (financial review F17, UI review step 3): banks, insurers and REITs get their own
 * rows instead of the almost empty industrial ones (app/statements.ts INDUSTRY_SECTIONS). Like EXTRA_CON they make no
 * columns of their own. Each list in priority order, the first tagged concept of a period wins (INDUSTRY_OPTIONS for the
 * ones that only fill a gap).
 */
export const INDUSTRY_CON: Record<string, string[]> = {
  // banks: net interest income and noninterest income are PART_CON (bank revenue); provision for credit losses, the
  // pre-CECL tag first, then the CECL expense line and the older loan loss lines
  provisionForCreditLosses: [
    'ProvisionForLoanLeaseAndOtherLosses',
    'CreditLossExpenseReversal',
    'ProvisionForLoanAndLeaseLosses',
    'ProvisionForLoanLossesExpensed',
  ],
  noninterestExpense: ['NoninterestExpense'],
  // loans net of the allowance (before and after CECL), the gross loans only where neither is tagged
  loans: [
    'LoansAndLeasesReceivableNetReportedAmount',
    'FinancingReceivableExcludingAccruedInterestAfterAllowanceForCreditLoss',
    'LoansAndLeasesReceivableNetOfDeferredIncome',
  ],
  deposits: ['Deposits'],
  // insurers: net premiums earned is PART_CON (the insurer signal); benefits and claims of life, health and property
  // and casualty filers, the whole of benefits, losses and expenses, net investment income
  benefitsAndClaims: [
    'PolicyholderBenefitsAndClaimsIncurredNet',
    'PolicyholderBenefitsAndClaimsIncurredHealthCare',
    'IncurredClaimsPropertyCasualtyAndLiability',
  ],
  benefitsLossesAndExpenses: ['BenefitsLossesAndExpenses'],
  netInvestmentIncome: ['NetInvestmentIncome'],
  // REITs: rental property net of depreciation; the depreciation of real estate (Schedule III, annual) and the gains on
  // sale of property for an approximate FFO (the tag lists of investments/Stocks scripts/sec/tags.ts)
  realEstateAssets: ['RealEstateInvestmentPropertyNet'],
  realEstateDepreciation: [
    'SECScheduleIIIRealEstateAccumulatedDepreciationDepreciationExpense',
    'RealEstateAccumulatedDepreciationDepreciationExpense',
  ],
  gainOnSaleOfRealEstate: [
    'GainLossOnSaleOfRealEstateInvestmentProperty',
    'GainsLossesOnSalesOfInvestmentRealEstate',
    'GainLossOnSaleOfProperties',
    'GainLossOnDispositionOfAssets',
    'GainLossOnSaleOfPropertyPlantEquipment',
  ],
};

/** How the INDUSTRY_CON rows choose between their concepts: gross loans and the generic gains only fill a gap. */
const INDUSTRY_OPTIONS: Record<string, ExtractOptions> = {
  loans: { fallbackOnly: ['LoansAndLeasesReceivableNetOfDeferredIncome'] },
  gainOnSaleOfRealEstate: { fallbackOnly: ['GainLossOnDispositionOfAssets', 'GainLossOnSaleOfPropertyPlantEquipment'] },
};

/**
 * The rows of the industry statements (app/statements.ts INDUSTRY_SECTIONS): INDUSTRY_CON and the parts the bank revenue
 * and the insurer signal already read (net interest income, noninterest income, net premiums earned).
 */
export const INDUSTRY_ROWS: Record<string, string[]> = {
  netInterestIncome: PART_CON.netInterestIncome,
  noninterestIncome: PART_CON.noninterestIncome,
  premiumsEarned: PART_CON.premiumsEarned,
  ...INDUSTRY_CON,
};

/** The INDUSTRY_ROWS of one company; like extractExtras they join after the columns are set. */
export function extractIndustry(facts: any, mode: DataMode, preference: CurrencyPreference): Record<string, ExtractedFact[]> {
  const rows: Record<string, ExtractedFact[]> = {};
  for (const [key, concepts] of Object.entries(INDUSTRY_ROWS)) rows[key] = extractMetric(facts, concepts, mode, preference, INDUSTRY_OPTIONS[key]);
  return rows;
}

/** How extractExtras chooses between the concepts of one EXTRA_CON row. */
const EXTRA_OPTIONS: Record<string, ExtractOptions> = {
  interestExpense: { fallbackOnly: ['InterestExpenseNonoperating', 'InterestAndDebtExpense', 'InterestExpenseDebt', 'InterestExpenseOperating'] },
};

/**
 * Total lines of an industry or taxonomy that are no alias of CON: a second tier that only fills a period the row
 * leaves empty or holds a WEAK_CON concept (withAliases). NEE tags its operating revenues as
 * RegulatedAndUnregulatedOperatingRevenue (FY2009-2025), IFRS filers the first line as RevenueFromContractsWithCustomers
 * (TTE, FNV, KGC, AU, TEAM), O as RealEstateRevenueNet (FY2012-2015), AEM as RevenueMineralSales (FY2010-2013), a BDC
 * its total investment income as GrossInvestmentIncomeOperating (MAIN).
 */
export const FILL_CON: Record<string, string[]> = {
  revenue: [
    'RegulatedAndUnregulatedOperatingRevenue',
    'RevenueFromContractsWithCustomers',
    'RealEstateRevenueNet',
    'RevenueMineralSales',
    'GrossInvestmentIncomeOperating',
  ],
};

/** Filers whose only revenue line is a tag that is a sub-line for others: MC tags total revenues as InvestmentBankingRevenue (GS: 9,348 of 58,283). */
export const REVENUE_FILL_BY_TICKER: Record<string, string[]> = {
  MC: ['InvestmentBankingRevenue'],
};

/**
 * Filers whose D&A line since some year is only a tag their other filings use next to a part of it, so provenAliases
 * rejects it. SHEL: the 20-Fs tag "Depreciation, depletion and amortisation" as DepreciationAndAmortisationExpense up to
 * FY2018 and with the same values as AdjustmentsForDepreciationAndAmortisationExpense, since FY2019 with that one alone;
 * its 6-K of 2026-07-30 has 11,926 of it next to DepreciationExpense 11,297 (without impairments). Not in KEPT_CONCEPTS:
 * other companies get this tag as a proven alias, and the fetcher keeps it as an alias candidate.
 * LPX: the cash flow line of the 10-Ks for FY2009-2018, 112.8 for FY2016 next to 86.0 for nine months (NOT_DEPRECIATION).
 */
export const DEPRECIATION_FILL_BY_TICKER: Record<string, string[]> = {
  SHEL: ['AdjustmentsForDepreciationAndAmortisationExpense'],
  LPX: ['OtherDepreciationAndAmortization'],
};

/** The fill aliases of one ticker only, per row. */
export const FILL_BY_TICKER: Record<string, Record<string, string[]>> = {
  revenue: REVENUE_FILL_BY_TICKER,
  depreciation: DEPRECIATION_FILL_BY_TICKER,
};

/** Concepts of a row that count as "nothing tagged" for the aliases: an alias replaces them and they prove nothing. */
export const WEAK_CON: Record<string, string[]> = {
  revenue: ['RevenueFromContractWithCustomerIncludingAssessedTax'],
};

/**
 * Every concept the static cache keeps by name (KEEP_CONCEPTS of scripts/fundamentals-data.py): the rows, the parts,
 * FILL_CON and REVENUE_FILL_BY_TICKER. The fetcher also keeps the alias candidates it finds in the facts.
 */
export const KEPT_CONCEPTS: string[] = [
  ...new Set(
    [
      ...Object.values(CON),
      ...Object.values(PART_CON),
      ...Object.values(EXTRA_CON),
      ...Object.values(INDUSTRY_CON),
      ...Object.values(FILL_CON),
      ...Object.values(REVENUE_FILL_BY_TICKER),
    ].flat(),
  ),
].sort();

/** Every concept of a CON row: what the fetcher compares candidate concepts with (ALIAS_BASE_CONCEPTS of scripts/fundamentals-data.py). */
export const ALIAS_BASE_CONCEPTS: string[] = [...new Set(Object.values(CON).flat())].sort();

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

/**
 * A cost of revenue, R&D or D&A alias below this share of another alias of the same filing and period is a sub-line, not the total
 * (ExtractOptions.partBelow): CAT tags CostOfGoodsAndServicesSold 33 next to CostOfRevenue 40,199 for FY2024, BE 21
 * next to 1,069, HEI and XYZ the same way. Half, like the revenue rule (TOTAL_FIRST_MIN_SHARE).
 */
export const COST_PART_BELOW = 0.5;

/**
 * D&A tags a filer uses for another line, not read for it. WFC: its cash flow line also holds the amortization and
 * accretion of securities and loans, 7,713 for FY2025 next to DepreciationAndAmortization 1,700, and its 10-Qs tag no
 * other one, so its quarters stay empty. BLK: DepreciationAndAmortization is property and equipment only, 270 for
 * FY2024 next to the 529 of the cash flow statement, and just over COST_PART_BELOW.
 * KEY: its D&A is the DepreciationAndAmortization of the segment table, 271 for FY2022. DepreciationDepletionAndAmortization
 * is premises and equipment only (96). The cash flow line is net of the accretion of securities (21 for FY2025, negative in
 * 2026), read only from the filings before the first one that tags the D&A apart (10-Q of 2016-11-07). Since the 10-Q of
 * 2025-05-06 DepreciationAndAmortization is on "Other direct noninterest expense", 1,335 for nine months, 2024 restated too,
 * and no filing gives the D&A any more: FY2024 and all periods of 2025 and later stay empty.
 * LPX: its 10-Ks tag the amortization of intangibles (3.2 for FY2016) or 0 under the names its 10-Qs use for the full D&A,
 * the full one of the year is in DEPRECIATION_FILL_BY_TICKER. Its 10-Qs of 2013-08-06 to 2014-11-05 have -1.5 and 0 under
 * that name, which made the Q4 of 2013 and 2014 the whole year.
 */
export const NOT_DEPRECIATION: Record<string, ExcludedFacts[]> = {
  WFC: [{ concept: 'DepreciationAmortizationAndAccretionNet' }],
  BLK: [{ concept: 'DepreciationAndAmortization' }],
  KEY: [
    { concept: 'DepreciationDepletionAndAmortization' },
    { concept: 'DepreciationAmortizationAndAccretionNet', filedFrom: '2016-11-01' },
    { concept: 'DepreciationAndAmortization', filedFrom: '2025-05-01' },
  ],
  LPX: [
    { concept: 'DepreciationDepletionAndAmortization', form: '10-K', filedBefore: '2017-01-01' },
    { concept: 'DepreciationAndAmortization', form: '10-K', filedBefore: '2020-01-01' },
    { concept: 'OtherDepreciationAndAmortization', form: '10-Q', filedFrom: '2013-08-01', filedBefore: '2015-01-01' },
  ],
};

/** The D&A tags that may hold the amortization too, unlike Depreciation. */
const FULL_DEPRECIATION = CON.depreciation.slice(0, CON.depreciation.indexOf('Depreciation'));
/** Two facts within this share are the same amount rounded differently. */
const SAME_AMOUNT = 0.01;
/** Fewer period ends with two different values than this share of the equal ones are slips of the filer (MSCI 2 of 51). */
const SLIPS_MAX = 0.1;

/**
 * The FULL_DEPRECIATION tags this company uses for depreciation alone, next to an amortization tagged apart: the tag
 * repeats Depreciation in at least ALIAS_MIN_PERIODS period ends and next to never holds another value than it in one filing. CME
 * tags 158.6 for 2019 as DepreciationAndAmortization, its quarters under both names, the amortization 314.7 apart.
 */
export function depreciationAloneTags(facts: any): string[] {
  const taxonomy = normalizeFacts(facts)?.['us-gaap'];
  const rowsOf = (concept: string): any[] =>
    Object.entries(taxonomy?.[concept]?.units || {}).flatMap(([unit, rows]) => (rows as any[]).map((row) => ({ ...row, unit })));
  if (!PART_CON.amortization.some((concept) => rowsOf(concept).length)) return [];
  const slot = (row: any) => `${row.unit}|${row.start}|${row.end}`;
  const plain = new Map<string, any[]>();
  for (const row of rowsOf('Depreciation')) plain.set(slot(row), [...(plain.get(slot(row)) || []), row]);
  return FULL_DEPRECIATION.filter((concept) => {
    const same = new Set<string>();
    const other = new Set<string>();
    for (const row of rowsOf(concept)) {
      const known = plain.get(slot(row)) || [];
      const differs = (item: any) => item.accn === row.accn && Math.abs(item.val - row.val) > Math.abs(row.val) * SAME_AMOUNT;
      if (known.some(differs)) other.add(row.end);
      if (row.val && known.some((item) => item.val === row.val)) same.add(row.end);
    }
    return same.size >= ALIAS_MIN_PERIODS && other.size < same.size * SLIPS_MAX;
  });
}

/** The facts with the rows of `alone` (depreciationAloneTags) under Depreciation, so the newest filing of either wins. */
function asDepreciation(facts: any, alone: string[]): any {
  const normalized = normalizeFacts(facts);
  const taxonomy = { ...normalized['us-gaap'] };
  const units: Record<string, any[]> = { ...taxonomy.Depreciation?.units };
  for (const concept of alone) {
    for (const [unit, rows] of Object.entries(taxonomy[concept].units)) units[unit] = [...(units[unit] || []), ...(rows as any[])];
    delete taxonomy[concept];
  }
  return { ...normalized, 'us-gaap': { ...taxonomy, Depreciation: { ...taxonomy.Depreciation, units } } };
}

/** How extractMetric chooses between the concepts of one row. */
export function metricOptions(key: string, ticker?: string | null): ExtractOptions {
  if (key === 'capex') return { absolute: true, fallbackOnly: CAPEX_FALLBACK };
  // JNJ tags its acquired in-process R&D 109 next to the 14,665 of FY2025, MCD a part of its D&A 457 next to 2,199
  if (key === 'costOfRevenue' || key === 'rnd') return { partBelow: COST_PART_BELOW };
  if (key === 'depreciation') {
    return { partBelow: COST_PART_BELOW, derivedByConcept: true, exclude: NOT_DEPRECIATION[String(ticker || '').toUpperCase()] };
  }
  if (key !== 'revenue') return {};
  return {
    maxOf: REVENUE_TOTALS,
    totalFirst: REVENUE_TOTAL_BY_TICKER[String(ticker || '').toUpperCase()] || REVENUE_TOTAL_FIRST,
  };
}

const KEPT_SET: ReadonlySet<string> = new Set(KEPT_CONCEPTS);

/** The listed fill aliases of a row for a company: FILL_CON and the ticker's own (FILL_BY_TICKER). */
export function listedFill(key: string, ticker?: string | null): string[] {
  const own = FILL_BY_TICKER[key]?.[String(ticker || '').toUpperCase()] || [];
  return [...(FILL_CON[key] || []), ...own];
}

/**
 * A CON row with its gaps filled: first from the listed fill aliases (the newest filing, then its largest listed
 * value), then from the aliases the company's filings prove (provenAliases). Only a period the row leaves empty or
 * holds a WEAK_CON concept in gets a value; nothing else changes.
 */
export function withAliases(
  facts: any,
  key: string,
  rows: ExtractedFact[],
  mode: DataMode,
  preference: CurrencyPreference,
  ticker?: string | null,
): ExtractedFact[] {
  const weak = WEAK_CON[key] || [];
  const { absolute, exclude } = metricOptions(key, ticker);
  const side: ExtractOptions = { absolute, exclude };
  let out = rows;
  const listed = listedFill(key, ticker);
  if (listed.length) out = fillGaps(out, extractMetric(facts, listed, mode, preference, { ...side, maxOf: listed }), weak);
  const proven = provenAliases(facts, CON[key].filter((concept) => !weak.includes(concept)), KEPT_SET);
  if (proven.length) out = fillGaps(out, extractMetric(facts, proven, mode, preference, side), weak);
  return out;
}

/**
 * Weighted share counts a Q4 EPS divides by, one kind per EPS row like the EPS rows themselves: the
 * cache keeps no basic weighted count of its own, only the one that serves both kinds.
 */
export const Q4_EPS_SHARES: Record<'epsDiluted' | 'epsBasic', string[]> = {
  epsDiluted: ['WeightedAverageNumberOfDilutedSharesOutstanding', 'WeightedAverageNumberOfShareOutstandingBasicAndDiluted'],
  epsBasic: ['WeightedAverageNumberOfShareOutstandingBasicAndDiluted'],
};

/**
 * Q mode: EPS of a Q4 column no filing reports, as Q4 net income (reported or derived) over the Q4
 * weighted share count an annual filing reports for the same 13 weeks, marked derived. Without that
 * count the cell stays empty: the full-year EPS minus the nine-month EPS is not the Q4 EPS (the share
 * count of each period differs). A Q4 column is a quarter key whose fiscal year `${key}|FY` is a column too.
 */
export function withQ4Eps(eps: ExtractedFact[], netIncome: ExtractedFact[], weighted: ExtractedFact[]): ExtractedFact[] {
  const have = new Set(eps.map((row) => row._periodKey));
  const years = new Set(netIncome.map((row) => row._periodKey).filter((key) => key.endsWith('|FY')));
  const shares = new Map(weighted.map((row) => [row._periodKey, row]));
  const currency = eps[0]?._currency;
  const added = netIncome.flatMap((ni): ExtractedFact[] => {
    const key = ni._periodKey;
    if (have.has(key) || !years.has(`${key}|FY`) || typeof ni.val !== 'number') return [];
    if (eps.length && ni._currency !== currency) return [];
    const count = shares.get(key);
    if (!count || typeof count.val !== 'number' || count.val <= 0 || !isQuarterLong(count)) return [];
    return [
      {
        ...ni,
        val: ni.val / count.val,
        _secUnit: `${ni._secUnit}/shares`,
        _concept: `${ni._concept} / ${count._concept}`,
        _derived: true,
        _derivedFrom: {
          netIncome: { start: ni.start, end: ni.end, accn: ni.accn },
          shares: { start: count.start, end: count.end, accn: count.accn },
        },
      },
    ];
  });
  return [...eps, ...added];
}

/**
 * Every dashboard row of one company. Rules on top of the concept order, each a no-op when its
 * part is not tagged: net income attributable to the parent from ProfitLoss minus minority
 * interest, bank revenue from net interest and noninterest income, D&A from depreciation plus
 * amortization, gross profit as revenue minus cost, in Q mode the Q4 EPS (withQ4Eps), the share counts in units
 * (withShareScale), and the gaps of every row filled from listed and proven aliases (withAliases), after the bank revenue and before the gross profit fallback.
 */
export function extractRows(
  facts: any,
  mode: DataMode,
  preference: CurrencyPreference,
  ticker?: string | null,
): Record<string, ExtractedFact[]> {
  const rows: Record<string, ExtractedFact[]> = {};
  const revenueFacts = withOneRevenueLine(facts);
  for (const [key, concepts] of Object.entries(CON)) {
    rows[key] = extractMetric(key === 'revenue' ? revenueFacts : facts, concepts, mode, preference, metricOptions(key, ticker));
  }
  const part = (key: string) => extractMetric(facts, PART_CON[key], mode, preference);
  const withheld = (key: string) => (mode === 'Q' ? new Set(PART_CON[key].flatMap((concept) => [...withheldQ4(facts, concept)])) : undefined);
  if (!PROFIT_LOSS_IS_PARENT.has(String(ticker || '').toUpperCase())) {
    const minority = withSignConsensus(part('noncontrollingNetIncome'), facts);
    rows.netIncome = withParentNetIncome(rows.netIncome, part('profitLoss'), minority, withheld('noncontrollingNetIncome'));
  }
  rows.revenue = withBankRevenue(rows.revenue, part('netInterestIncome'), part('noninterestIncome'), REVENUE_TOTAL_FIRST);
  for (const key of Object.keys(CON)) rows[key] = withAliases(key === 'revenue' ? revenueFacts : facts, key, rows[key], mode, preference, ticker);
  // the source of a cell names what its filing tags (withOneRevenueLine)
  rows.revenue = rows.revenue.map((row) => (row._taggedAs ? { ...row, _concept: row._taggedAs } : row));
  const alone = depreciationAloneTags(facts);
  const depreciationFacts = alone.length ? asDepreciation(facts, alone) : facts;
  if (alone.length) {
    const read = extractMetric(depreciationFacts, CON.depreciation, mode, preference, metricOptions('depreciation', ticker));
    rows.depreciation = withAliases(depreciationFacts, 'depreciation', read, mode, preference, ticker);
  }
  const plain = extractMetric(depreciationFacts, ['Depreciation'], mode, preference);
  rows.depreciation = withAmortization(rows.depreciation, part('amortization'), plain, withheld('amortization'));
  if (mode === 'Q') rows.depreciation = withoutDepreciationOnly(rows.depreciation, plain);
  rows.grossProfit = withGrossProfitFallback(rows.grossProfit, rows.revenue, rows.costOfRevenue);
  if (mode === 'Q') {
    for (const key of ['epsDiluted', 'epsBasic'] as const) {
      rows[key] = withQ4Eps(rows[key], rows.netIncome, extractMetric(facts, Q4_EPS_SHARES[key], mode, preference));
    }
  }
  rows.sharesOut = shareCountsInUnits(facts, rows.sharesOut, CON.sharesOut, rows, mode, preference);
  return rows;
}

/** withShareScale with the net income and EPS of `company` (extractRows) and the counts of `concepts`. */
function shareCountsInUnits(
  facts: any,
  counts: ExtractedFact[],
  concepts: string[],
  company: Record<string, ExtractedFact[]>,
  mode: DataMode,
  preference: CurrencyPreference,
): ExtractedFact[] {
  let parts: ExtractedFact[] | undefined; // read only when a count is broken
  const all = () => (parts ??= Object.values(extractParts(facts, concepts, mode, preference)).flat());
  return withShareScale(counts, shareChecks(company), (periodKey) => all().filter((row) => row._periodKey === periodKey));
}

/** The EXTRA_CON rows of one company (see there); `company`: its extractRows, to check the diluted share count against. */
export function extractExtras(
  facts: any,
  mode: DataMode,
  preference: CurrencyPreference,
  company: Record<string, ExtractedFact[]> = {},
): Record<string, ExtractedFact[]> {
  const rows: Record<string, ExtractedFact[]> = {};
  for (const [key, concepts] of Object.entries(EXTRA_CON)) rows[key] = extractMetric(facts, concepts, mode, preference, EXTRA_OPTIONS[key]);
  rows.dilutedShares = shareCountsInUnits(facts, rows.dilutedShares, EXTRA_CON.dilutedShares, company, mode, preference);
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

const byKey = (list: ExtractedFact[] | undefined) => new Map((list || []).map((row) => [row._periodKey, row]));

/** Net income over diluted and basic EPS of each period, what a share count is checked against. */
function shareChecks(rows: Record<string, ExtractedFact[]>): (periodKey: string) => ShareCheck[] {
  const netIncome = byKey(rows.netIncome);
  const diluted = byKey(rows.epsDiluted);
  const basic = byKey(rows.epsBasic);
  return (periodKey) => {
    const ni = netIncome.get(periodKey);
    return [diluted.get(periodKey), basic.get(periodKey)]
      .filter((eps) => ni && eps && eps._currency === ni._currency)
      .map((eps) => {
        const check = impliedShares(ni!.val, eps!.val);
        return check && { ...check, filed: eps!.filed };
      })
      .filter((check): check is ShareCheck & { filed: string } => check !== null);
  };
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
  const parts = CON.sharesOut.map((concept) => byKey(shareParts[concept]));
  const shares = [...(rows.sharesOut || [])].sort((a, b) => a._periodKey.localeCompare(b._periodKey));

  const checksOf = shareChecks(rows);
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
