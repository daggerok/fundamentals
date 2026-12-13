/// <reference lib="esnext" />
// The words of the data, each a t() literal (pattern i18n-en-ru: keys are never built at run time, so the coverage test
// of app/i18n sees every one): metric names and formulas, the reasons of an n/m cell, the marks of a derived value, the
// revenue warnings, the section titles, the empty texts and the words of a failed load. A function, not a constant, so
// the words follow a language switch
import { t } from '../app/i18n';
import type { LoadErrorKind, LoadFailure } from '../app/load-error';
import type { DataSource, Mode } from '../app/prefs';

/** the name of a metric row or chart (keys of app/statements.ts) */
export function metricName(key: string): string | undefined {
  const names: Record<string, string> = {
    revenue: t('Revenue'),
    costOfRevenue: t('Cost of Revenue'),
    grossProfit: t('Gross Profit'),
    rnd: t('R&D Expense'),
    sga: t('SG&A Expense'),
    operatingIncome: t('Operating Income'),
    netIncome: t('Net Income'),
    epsDiluted: t('EPS diluted'),
    epsBasic: t('EPS basic'),
    grossMargin: t('Gross Margin'),
    netMargin: t('Net Margin'),
    opMargin: t('Operating Margin'),
    ocf: t('Operating CF'),
    capex: t('CapEx'),
    depreciation: t('D&A'),
    dividendsPaid: t('Dividends Paid'),
    dividendPerShare: t('Dividend per Share (reported)'),
    dividendFcfPayout: t('Dividend / FCF'),
    earningsPayout: t('Dividend / Net Income'),
    dividendCashGrowth: t('Dividend Cash Paid YoY'),
    dividendFfoPayout: t('Dividend / FFO (approx.)'),
    shareRepurchase: t('Share Buybacks'),
    fcf: t('Free Cash Flow'),
    assets: t('Total Assets'),
    currentAssets: t('Current Assets'),
    cash: t('Cash & Equiv.'),
    receivables: t('Receivables'),
    inventory: t('Inventory'),
    ppe: t('PP&E'),
    goodwill: t('Goodwill'),
    intangibles: t('Intangibles'),
    liabilities: t('Total Liabilities'),
    currentLiabilities: t('Current Liabilities'),
    payables: t('Accounts Payable'),
    shortTermDebt: t('Short-term Debt'),
    longTermDebt: t('Long-term Debt'),
    equity: t('Equity'),
    roe: t('ROE'),
    roa: t('ROA'),
    debtToEquity: t('Debt/Equity'),
    currentRatio: t('Current Ratio'),
    sharesOut: t('Shares Outstanding'),
    revenuePerShare: t('Revenue/Share'),
    fcfPerShare: t('FCF/Share'),
    interestExpense: t('Interest Expense'),
    revenueGrowth: t('Revenue YoY'),
    netIncomeGrowth: t('Net Income YoY'),
    revenueCagr3: t('Revenue CAGR 3Y'),
    revenueCagr5: t('Revenue CAGR 5Y'),
    netIncomeCagr3: t('Net Income CAGR 3Y'),
    netIncomeCagr5: t('Net Income CAGR 5Y'),
    ebitda: t('EBITDA'),
    interestCoverage: t('Interest Coverage'),
    sbc: t('Stock-based Comp.'),
    fcfMargin: t('FCF Margin'),
    cashConversion: t('Cash Conversion'),
    fcfAfterSbc: t('FCF minus SBC'),
    payoutFcf: t('Total Payout / FCF'),
    netDebt: t('Net Debt'),
    netDebtToEbitda: t('Net Debt/EBITDA'),
    dso: t('DSO, days'),
    dio: t('DIO, days'),
    dpo: t('DPO, days'),
    dilutedShares: t('Diluted Shares (weighted)'),
    dilution: t('Share Dilution YoY'),
    // the industry statements (F17)
    netInterestIncome: t('Net Interest Income'),
    noninterestIncome: t('Noninterest Income'),
    provisionForCreditLosses: t('Provision for Credit Losses'),
    noninterestExpense: t('Noninterest Expense'),
    efficiencyRatio: t('Efficiency Ratio'),
    loans: t('Loans'),
    deposits: t('Deposits'),
    loansToDeposits: t('Loans/Deposits'),
    premiumsEarned: t('Premiums Earned'),
    netInvestmentIncome: t('Net Investment Income'),
    benefitsAndClaims: t('Benefits and Claims'),
    benefitsLossesAndExpenses: t('Benefits, Losses and Expenses'),
    lossRatio: t('Loss Ratio (approx.)'),
    gainOnSaleOfRealEstate: t('Gains on Sale of Real Estate'),
    ffo: t('FFO (approx.)'),
    ffoPerShare: t('FFO/Share (approx.)'),
    realEstateAssets: t('Real Estate, net'),
  };
  return names[key];
}

/** the formula of a row, its tooltip: `<key>.<mode>` first, then `<key>` */
export function metricTip(key: string, mode: Mode): string | undefined {
  const tips: Record<string, string> = {
    'roe.Y': t('Net income / the average of the opening and closing equity (opening = the previous fiscal year end); empty for the first year'),
    'roa.Y': t('Net income / the average of the opening and closing total assets (opening = the previous fiscal year end); empty for the first year'),
    interestExpense: t('Interest expense as the company tags it (InterestExpense; a year without it: InterestExpenseNonoperating, InterestAndDebtExpense or InterestExpenseDebt)'),
    revenueGrowth: t('Revenue / revenue of the same period a year earlier - 1; quarterly mode: a quarter against the same quarter, TTM against the 12 months a year earlier'),
    netIncomeGrowth: t('Net income / net income of the same period a year earlier - 1; quarterly mode: a quarter against the same quarter, TTM against the 12 months a year earlier'),
    revenueCagr3: t('Compound annual growth: (revenue / revenue 3 years earlier)^(1/3) - 1; quarterly mode: on the 12 months to the column (TTM)'),
    revenueCagr5: t('Compound annual growth: (revenue / revenue 5 years earlier)^(1/5) - 1; quarterly mode: on the 12 months to the column (TTM)'),
    netIncomeCagr3: t('Compound annual growth: (net income / net income 3 years earlier)^(1/3) - 1; quarterly mode: on the 12 months to the column (TTM)'),
    netIncomeCagr5: t('Compound annual growth: (net income / net income 5 years earlier)^(1/5) - 1; quarterly mode: on the 12 months to the column (TTM)'),
    ebitda: t('EBITDA = operating income + D&A'),
    interestCoverage: t('Interest coverage = operating income / interest expense: how many times the profit covers the interest on debt'),
    sbc: t('Share-based compensation, added back in the cash flow statement (ShareBasedCompensation)'),
    fcfMargin: t('Free cash flow / revenue; FCF = operating CF - CapEx'),
    cashConversion: t('Cash conversion = operating CF / net income: how much of the reported profit arrived as cash'),
    fcfAfterSbc: t('Operating CF - CapEx - share-based compensation'),
    payoutFcf: t('(Dividends + buybacks) / free cash flow; a missing one counts as 0'),
    dividendFcfPayout: t('Dividends paid / free cash flow; unlike Total Payout / FCF, this excludes share buybacks. It is not meaningful when free cash flow is zero or negative.'),
    earningsPayout: t('Cash dividends paid / net income of the same period; a non-positive net income makes the ratio not meaningful.'),
    dividendCashGrowth: t('Growth in total cash dividends paid versus the same period a year earlier. This is not dividend-per-share growth: changes in share count can affect it.'),
    dividendFfoPayout: t('Approximate REIT payout ratio: cash dividends paid / approximate FFO (net income + depreciation and amortization - gains on real estate sales).'),
    dividendPerShare: t('Per-share dividend amount reported by the issuer in SEC XBRL. Tag availability and period meaning vary; this is not a complete payment history or dividend yield.'),
    netDebt: t('Total debt - cash and equivalents - short-term investments (ShortTermInvestments, else MarketableSecuritiesCurrent, else AvailableForSaleSecuritiesDebtSecuritiesCurrent; already inside the cash line of a company that reports cash and short-term investments as one line)'),
    netDebtToEbitda: t('Net debt / EBITDA (operating income + D&A); quarterly mode: net debt at the column over EBITDA of the 12 months to it (TTM). Below zero: more cash than debt'),
    dso: t('Days sales outstanding = receivables / revenue x 365 (closing balance); quarterly mode: revenue of the 12 months to the column (TTM)'),
    dio: t('Days inventory outstanding = inventory / cost of revenue x 365 (closing balance); quarterly mode: cost of the 12 months to the column (TTM)'),
    dpo: t('Days payables outstanding = accounts payable / cost of revenue x 365 (closing balance); quarterly mode: cost of the 12 months to the column (TTM)'),
    dilutedShares: t('Weighted average diluted share count of the period'),
    dilution: t('Diluted weighted shares / the same a year earlier - 1 (a quarter against the same quarter); above zero: dilution, below: buybacks shrink the count'),
    netInterestIncome: t('Interest earned on loans and securities minus interest paid on deposits and debt (InterestIncomeExpenseNet)'),
    noninterestIncome: t('Fees, commissions, trading and other income that is not interest (NoninterestIncome)'),
    provisionForCreditLosses: t('What the bank sets aside for loans it expects to lose (ProvisionForLoanLeaseAndOtherLosses, else CreditLossExpenseReversal)'),
    noninterestExpense: t('Salaries, premises, technology and other costs of running the bank (NoninterestExpense)'),
    efficiencyRatio: t('Noninterest expense / revenue (net interest income + noninterest income); lower is better, many banks run at 55% to 65%'),
    loans: t('Loans net of the allowance for credit losses (gross loans where the net amount is not tagged), at the balance sheet date'),
    deposits: t('Customer deposits at the balance sheet date (Deposits)'),
    loansToDeposits: t('Loans / deposits at the balance sheet date: how much of its deposits the bank has lent out'),
    premiumsEarned: t('Net premiums earned over the period (PremiumsEarnedNet)'),
    netInvestmentIncome: t('Income from the investments that back the reserves (NetInvestmentIncome)'),
    benefitsAndClaims: t('Policyholder benefits and claims incurred, net (life, health, property and casualty tags)'),
    benefitsLossesAndExpenses: t('All benefits, losses and expenses together (BenefitsLossesAndExpenses)'),
    lossRatio: t('Approximate: benefits and claims / net premiums earned. Life insurers book benefits beyond premiums (reserve growth, annuities), so above 100% is common there; not the combined ratio'),
    gainOnSaleOfRealEstate: t('Gains on sales of real estate (a loss below zero); tagged only in a period with sales'),
    ffo: t('Approximate funds from operations = net income + D&A (else the Schedule III depreciation of real estate) - gains on sale of real estate (a missing gain counts as 0). The reported FFO also adds back impairments and differs in other details'),
    ffoPerShare: t('FFO per share = FFO (approx.) / shares outstanding: the cash earnings of a REIT that fall on one share'),
    realEstateAssets: t('Real estate held for investment, net of accumulated depreciation (RealEstateInvestmentPropertyNet)'),
  };
  return tips[`${key}.${mode}`] ?? tips[key];
}

/** what a metric is in plain words, for the rows that have no formula of their own (a line as reported); `metricHint` takes this or the formula */
export function metricAbout(key: string): string | undefined {
  const about: Record<string, string> = {
    revenue: t('Total sales of the company in the period, before any cost is taken off; the top line of the income statement'),
    costOfRevenue: t('What it cost the company to produce what it sold: materials, labor and delivery directly tied to the sales'),
    grossProfit: t('Revenue minus the cost of revenue: what is left to pay for everything else the company spends on'),
    rnd: t('Money spent on research and development of new products and technology in the period'),
    sga: t('Selling, general and administrative costs: marketing, sales staff, offices and management salaries'),
    operatingIncome: t('Profit from the core business: gross profit minus operating costs, before interest and taxes'),
    netIncome: t('What is left for the owners after all costs, interest and taxes: the bottom line of the income statement'),
    epsDiluted: t('Net income per share, counting also the shares that options and convertibles could add: the cautious earnings per share'),
    epsBasic: t('Net income divided by the shares outstanding in the period, without options and convertibles'),
    grossMargin: t('Gross profit as a share of revenue: how many cents of each sales dollar remain after the direct costs'),
    netMargin: t('Net income as a share of revenue: how many cents of each sales dollar the owners finally keep'),
    opMargin: t('Operating income as a share of revenue: how profitable the core business is before interest and taxes'),
    ocf: t('Cash the business itself brought in during the period, before investing and financing; hard to dress up with accounting'),
    capex: t('Cash spent on buying and upgrading long-lived assets such as plants, equipment and buildings (capital expenditure)'),
    depreciation: t('Depreciation and amortization: the part of past purchases written off as a cost in this period, with no cash leaving now'),
    dividendsPaid: t('Cash the company paid to its shareholders as dividends in the period'),
    shareRepurchase: t('Cash spent on buying back the own shares from the market; it shrinks the share count and returns cash to owners'),
    fcf: t('Cash left after the investment in the business: operating cash flow minus CapEx; what can go to owners or debt'),
    assets: t('Everything the company owns that has value: cash, receivables, inventory, equipment, buildings and more'),
    currentAssets: t('Assets that turn into cash within a year: cash, receivables and inventory'),
    cash: t('Cash and the near-cash holdings the company can spend at once, at the balance sheet date'),
    receivables: t('Money customers still owe the company for goods and services already delivered, at the balance sheet date'),
    inventory: t('Goods and materials the company holds for sale or production, at the balance sheet date'),
    ppe: t('Property, plant and equipment: the land, buildings and machines the company uses, net of accumulated depreciation'),
    goodwill: t('The premium the company paid for acquisitions above the value of the assets it received; it is not a physical asset'),
    intangibles: t('Assets with no physical form, such as patents, brands and customer lists, net of amortization'),
    liabilities: t('Everything the company owes: debt, payables, deferred revenue and other obligations'),
    currentLiabilities: t('Obligations due within a year: payables, short-term debt and the like'),
    payables: t('Money the company owes its suppliers for goods and services it already received'),
    shortTermDebt: t('Borrowings that must be repaid within a year, including the part of long-term debt coming due'),
    longTermDebt: t('Borrowings that fall due later than a year from the balance sheet date, such as bonds and term loans'),
    equity: t('What belongs to the shareholders: total assets minus total liabilities, at the balance sheet date'),
    debtToEquity: t('Total debt divided by equity: how much the company borrowed for each dollar the owners put in'),
    currentRatio: t('Current assets divided by current liabilities: whether the cash due within a year covers the bills due within a year'),
    sharesOut: t('The number of shares held by investors at the date of the report, as the company states it'),
    revenuePerShare: t('Revenue divided by shares outstanding: the sales that fall on one share'),
    fcfPerShare: t('Free cash flow divided by shares outstanding: the free cash that falls on one share'),
  };
  return about[key];
}

/** what a row's name explains, in the Guide and in the tooltip of its name: its formula, else what it is */
export const metricHint = (key: string, mode: Mode): string | undefined => metricTip(key, mode) ?? metricAbout(key);

/** why a ratio cell shows n/m (app/process.ts reasons) */
export function notMeaningfulText(reason: string): string {
  const why: Record<string, string> = {
    negativeEquity: t('Not meaningful: equity is zero or negative'),
    shareCount: t('Not meaningful: the tagged share count does not match net income / EPS (a scale error or another share basis)'),
    negativeBase: t('Not meaningful: the value a year earlier is zero or negative'),
    cagrSign: t('Not meaningful: the first or the last value is zero or negative'),
    negativeIncome: t('Not meaningful: net income is zero or negative'),
    negativeFcf: t('Not meaningful: free cash flow is zero or negative'),
    negativeFfo: t('Not meaningful: approximate FFO is zero or negative'),
    negativeEbitda: t('Not meaningful: EBITDA is zero or negative'),
    noInterest: t('Not meaningful: interest expense is zero or negative'),
    negativeRevenue: t('Not meaningful: revenue is zero or negative'),
    negativeCost: t('Not meaningful: cost of revenue is zero or negative'),
    shareScale: t('Not meaningful: one share count is more than 20 times the other, a scale error (one year tagged in thousands)'),
    noDeposits: t('Not meaningful: deposits are zero or negative'),
    noPremiums: t('Not meaningful: net premiums earned are zero or negative'),
    bank: t('Not meaningful for a bank or a broker (the company reports noninterest income): interest is its business, deposits fund it, it has no inventory or trade receivables'),
    insurer: t('Not meaningful for an insurer (the company reports net premiums earned): premiums and the investments that back its reserves are its business, not trade working capital or a cost of debt'),
  };
  return why[reason] ?? t('n/m');
}

/** the name of an industry whose statements the dashboard shows (app/industry.ts) */
export function industryName(kind: string): string {
  const names: Record<string, string> = {
    bank: t('Bank'),
    insurer: t('Insurer'),
    reit: t('REIT'),
    utility: t('Utility'),
  };
  return names[kind] ?? kind;
}

/** what the dashboard does for an industry, said once under the company header */
export function industryNote(kind: string): string {
  const notes: Record<string, string> = {
    bank: t('Bank statements: net interest income, provisions, loans and deposits instead of gross profit, working capital and free cash flow'),
    insurer: t('Insurer statements: premiums, benefits and claims and an approximate loss ratio instead of gross profit, working capital and free cash flow'),
    reit: t('REIT statements: an approximate FFO and the real estate it owns instead of gross profit and free cash flow'),
    utility: t('A utility: free cash flow is often negative by design, the spending on its network is funded with debt and earned back through regulated rates'),
  };
  return notes[kind] ?? '';
}

/** how a value that no filing reports for its own period was made */
export function derivedText(kind: string): string {
  const how: Record<string, string> = {
    fyMinus9m: t('derived: FY minus 9 months'),
    perShare: t('derived: Q4 net income / Q4 weighted shares'),
  };
  return how[kind] ?? kind;
}

/** why a revenue cell may not be the total (F1, F2) */
export function revenueWarnText(check: string): string {
  const why: Record<string, string> = {
    otherTag: t('Another revenue tag of the same filing'),
    belowNetIncome: t('Revenue is below net income: it may be a part of the total (fee revenue of a bank) or net income holds a one-time gain. Margins and revenue per share are hidden'),
    belowGrossProfit: t('Revenue is below gross profit, so it is a part of the total. Margins and revenue per share are hidden'),
  };
  return why[check] ?? check;
}

/** the title of a statement section (titleKey of app/statements.ts) */
export function sectionTitle(titleKey: string): string | undefined {
  const titles: Record<string, string> = {
    'section.income': t('📊 Income Statement'),
    'section.cash': t('💰 Cash Flow'),
    'section.balance': t('🏦 Balance Sheet'),
    'section.pershare': t('📈 Per Share & Other'),
    'section.dividends': t('💵 Dividends'),
  };
  return titles[titleKey];
}

/** the text of a section without rows; a mode the company has not got never gets here, the page draws Annual then
 * (app/period.ts pageMode) */
export const emptyText = (): string => t('The company reports none of these metrics in this mode.');

/** the words of a failed load (app/load-error.ts kinds); the raw probe lines stay in Debug */
export function loadErrorText(f: LoadFailure): string {
  const sym = f.sym ?? '';
  const detail = f.detail.split('\n')[0] ?? '';
  if (f.kind === 'proxy-down' && f.cacheMiss && f.sym) return `${t('{sym} is not in the static cache.', { sym })} ${t('The SEC proxy is not reachable.')}`;
  const words: Record<LoadErrorKind, string> = {
    'unknown-ticker': t('{sym} is not in the SEC list of companies.'),
    'not-cached': t('{sym} is not in the published cache of this site.'),
    'proxy-down': t('The SEC proxy is not reachable.'),
    'sec-refused': t('SEC refused the request (403 or 429). Wait a minute and retry.'),
    'no-facts': t('SEC has no usable financial data for {sym}.'),
    'no-list': t('The list of tickers could not be loaded.'),
    other: t('Loading failed: {detail}'),
  };
  return words[f.kind].split('{sym}').join(sym).split('{detail}').join(detail);
}

/** where the data of a data source comes from */
export function sourceHint(source: DataSource): string {
  return source === 'cache' ? t('Same-origin ./data/fundamentals/{TICKER}.json (pre-fetched for GitHub Pages)') : t('Live SEC EDGAR via local proxy');
}
