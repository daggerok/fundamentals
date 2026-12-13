/// <reference types="bun" />
/// <reference lib="esnext" />
// The statements by industry (financial review F17): which rows a bank, an insurer, a REIT and a utility get, and the
// ratios proc() computes for them, on small made-up 10-K facts (the cached companies are pinned in industry-cache.test.ts)
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { proc } from './process';
import { ALL_SECTIONS, DIVIDENDS_SECTION, FLOW_KEYS, INDUSTRY_SECTIONS, rowDef, SEC, sectionsFor } from './statements';

const log = console.log;
beforeAll(() => {
  console.log = () => {};
});
afterAll(() => {
  console.log = log;
});

const keys = (sections: typeof SEC) => sections.flatMap((s) => [...s.metrics, ...(s.computed || [])].map((m) => m.key));

describe('the sections of each industry', () => {
  test('all companies get the shared Dividends section after their four industry-specific statement sections', () => {
    for (const industry of [null, undefined, 'utility', 'bank', 'insurer', 'reit'] as const) {
      expect(sectionsFor(industry).at(-1)?.titleKey).toBe(DIVIDENDS_SECTION.titleKey);
      expect(sectionsFor(industry).slice(0, -1).map((section) => section.titleKey)).toEqual(SEC.map((section) => section.titleKey));
      const dividendKeys = keys(sectionsFor(industry).slice(-1));
      expect(dividendKeys).toContain('dividendsPaid');
      if (industry === 'bank' || industry === 'insurer') expect(dividendKeys).not.toContain('fcf');
      if (industry === 'reit') { expect(dividendKeys).toContain('dividendFfoPayout'); expect(dividendKeys).not.toContain('fcf'); }
      if (industry === null || industry === undefined || industry === 'utility') expect(dividendKeys).not.toContain('dividendFfoPayout');
    }
    for (const kind of ['bank', 'insurer', 'reit'] as const) {
      expect(INDUSTRY_SECTIONS[kind].map((s) => s.titleKey)).toEqual(SEC.map((s) => s.titleKey));
      expect(INDUSTRY_SECTIONS[kind].map((s) => s.flow)).toEqual(SEC.map((s) => s.flow));
    }
  });

  test('a bank: its own rows in, gross profit, working capital, EBITDA and free cash flow out', () => {
    const bank = keys(sectionsFor('bank'));
    for (const k of ['netInterestIncome', 'noninterestIncome', 'provisionForCreditLosses', 'noninterestExpense', 'efficiencyRatio', 'loans', 'deposits', 'loansToDeposits', 'roe', 'netIncome']) expect(bank).toContain(k);
    for (const k of ['grossProfit', 'grossMargin', 'currentAssets', 'inventory', 'dso', 'ebitda', 'fcf', 'capex', 'debtToEquity', 'currentRatio']) expect(bank).not.toContain(k);
  });

  test('an insurer: premiums, benefits and the loss ratio; a REIT: FFO, real estate and no free cash flow', () => {
    const insurer = keys(sectionsFor('insurer'));
    for (const k of ['premiumsEarned', 'netInvestmentIncome', 'benefitsAndClaims', 'benefitsLossesAndExpenses', 'lossRatio']) expect(insurer).toContain(k);
    for (const k of ['grossProfit', 'fcf', 'inventory', 'ebitda', 'debtToEquity']) expect(insurer).not.toContain(k);
    const reit = keys(sectionsFor('reit'));
    for (const k of ['ffo', 'ffoPerShare', 'realEstateAssets', 'gainOnSaleOfRealEstate', 'depreciation', 'netDebt']) expect(reit).toContain(k);
    for (const k of ['grossProfit', 'grossMargin', 'fcf', 'fcfMargin', 'capex', 'fcfPerShare']) expect(reit).not.toContain(k);
  });

  test('every row has one definition; the income rows of every industry are flows (TTM sums them), balances are not', () => {
    for (const section of ALL_SECTIONS) for (const m of [...section.metrics, ...(section.computed || [])]) expect(rowDef(m.key)?.def).toEqual(m);
    expect(rowDef('lossRatio')).toMatchObject({ computed: true, def: { unit: '%' } });
    expect(rowDef('deposits')).toMatchObject({ computed: false, def: { unit: '$M' } });
    expect(rowDef('nothing')).toBeUndefined();
    for (const k of ['netInterestIncome', 'provisionForCreditLosses', 'premiumsEarned', 'benefitsAndClaims', 'gainOnSaleOfRealEstate', 'revenue']) expect(FLOW_KEYS.has(k)).toBe(true);
    for (const k of ['loans', 'deposits', 'realEstateAssets', 'assets']) expect(FLOW_KEYS.has(k)).toBe(false);
  });
});

/** a 10-K fact of one fiscal year (a flow) or of its year end (a balance) */
const fy = (year: number, val: number, balance = false) => ({
  ...(balance ? {} : { start: `${year}-01-01` }),
  end: `${year}-12-31`,
  val,
  form: '10-K',
  fy: year,
  fp: 'FY',
  filed: `${year + 1}-02-15`,
  accn: `0000000000-${String(year + 1).slice(2)}-000001`,
});
const facts = (concepts: Record<string, Array<ReturnType<typeof fy>>>) => ({
  'us-gaap': Object.fromEntries(Object.entries(concepts).map(([c, rows]) => [c, { units: { [c.startsWith('EarningsPerShare') ? 'USD/shares' : 'USD']: rows } }])),
});
const at = (pd: ReturnType<typeof proc>, key: string, label: string) =>
  (pd.computedSeries[key] || pd.metricSeries[key])?.find((d) => pd.getLabel(d.periodKey) === label);

describe('proc: the industry and its rows', () => {
  const bank = facts({
    Revenues: [fy(2024, 100_000), fy(2025, 110_000)],
    NetIncomeLoss: [fy(2024, 30_000), fy(2025, 33_000)],
    InterestIncomeExpenseNet: [fy(2025, 60_000)],
    NoninterestIncome: [fy(2025, 50_000)],
    NoninterestExpense: [fy(2025, 60_500)],
    ProvisionForLoanLeaseAndOtherLosses: [fy(2025, 9_000)],
    LoansAndLeasesReceivableNetReportedAmount: [fy(2025, 800_000, true)],
    // gross loans only fill a period the net amount leaves empty
    LoansAndLeasesReceivableNetOfDeferredIncome: [fy(2025, 820_000, true), fy(2024, 790_000, true)],
    Deposits: [fy(2025, 1_000_000, true), fy(2024, 0, true), fy(2019, 5, true)],
    Assets: [fy(2024, 1_400_000, true), fy(2025, 1_500_000, true)],
    StockholdersEquity: [fy(2024, 140_000, true), fy(2025, 150_000, true)],
  });

  test('the SIC code decides the industry; without it the tags do', () => {
    expect(proc(bank, 'Y', false, 'BNK', '6021').industry).toEqual({ kind: 'bank', by: 'sic', sic: 6021 });
    expect(proc(bank, 'Y', false, 'BNK').industry).toEqual({ kind: 'bank', by: 'tags' });
    expect(proc(bank, 'Y', false, 'BNK', '7389').industry).toEqual({ kind: null, by: 'sic', sic: 7389 });
  });

  test('a bank: efficiency ratio, loans net first, loans/deposits, n/m without deposits; the industry rows add no column', () => {
    const pd = proc(bank, 'Y', false, 'BNK', '6021');
    expect(pd.getLabel(pd.periodKeys[0]!)).toBe('2024');
    expect(pd.periodKeys.map(pd.getLabel)).toEqual(['2024', '2025']);
    expect(at(pd, 'efficiencyRatio', '2025')!.value).toBeCloseTo(55, 9);
    expect(at(pd, 'provisionForCreditLosses', '2025')!.value).toBe(9_000);
    expect(at(pd, 'loans', '2025')!.value).toBe(800_000);
    expect(at(pd, 'loans', '2024')!.value).toBe(790_000);
    expect(at(pd, 'loansToDeposits', '2025')!.value).toBeCloseTo(80, 9);
    expect(at(pd, 'loansToDeposits', '2024')).toMatchObject({ value: null, nm: 'noDeposits' });
    expect(at(pd, 'netInterestIncome', '2025')!.value).toBe(60_000);
    // Compare reads the industrial rows: a bank's EBITDA there is n/m as before
    expect(at(pd, 'ebitda', '2025')).toMatchObject({ value: null, nm: 'bank' });
  });

  test('an insurer: the loss ratio is benefits and claims over net premiums earned', () => {
    const pd = proc(facts({
      Revenues: [fy(2025, 70_000)],
      NetIncomeLoss: [fy(2025, 4_000)],
      PremiumsEarnedNet: [fy(2025, 45_000)],
      PolicyholderBenefitsAndClaimsIncurredNet: [fy(2025, 49_500)],
      NetInvestmentIncome: [fy(2025, 20_000)],
    }), 'Y', false, 'INS', '6311');
    expect(pd.industry.kind).toBe('insurer');
    expect(at(pd, 'lossRatio', '2025')!.value).toBeCloseTo(110, 9);
    expect(at(pd, 'netInvestmentIncome', '2025')!.value).toBe(20_000);
  });

  test('a REIT: FFO = net income + D&A - gains on sale, a year without sales counts 0; FFO per share', () => {
    const pd = proc(facts({
      Revenues: [fy(2024, 5_000), fy(2025, 5_300)],
      NetIncomeLoss: [fy(2024, 900), fy(2025, 1_000)],
      DepreciationDepletionAndAmortization: [fy(2024, 2_300), fy(2025, 2_400)],
      GainLossOnSaleOfRealEstateInvestmentProperty: [fy(2025, 150)],
      EarningsPerShareDiluted: [fy(2024, 1.0), fy(2025, 1.1)],
      CommonStockSharesOutstanding: [fy(2024, 900, true), fy(2025, 910, true)],
      RealEstateInvestmentPropertyNet: [fy(2025, 50_000, true)],
    }), 'Y', false, 'O', '6798');
    expect(pd.industry.kind).toBe('reit');
    expect(at(pd, 'ffo', '2025')!.value).toBe(1_000 + 2_400 - 150);
    expect(at(pd, 'ffo', '2024')!.value).toBe(900 + 2_300);
    expect(at(pd, 'ffoPerShare', '2025')!.value).toBeCloseTo(3_250 / 910, 9);
    // without D&A the Schedule III depreciation of real estate stands in
    const noDna = proc(facts({
      Revenues: [fy(2025, 5_300)],
      NetIncomeLoss: [fy(2025, 1_000)],
      SECScheduleIIIRealEstateAccumulatedDepreciationDepreciationExpense: [fy(2025, 1_500)],
    }), 'Y', false, 'R', '6798');
    expect(at(noDna, 'ffo', '2025')!.value).toBe(2_500);
    expect(at(pd, 'realEstateAssets', '2025')!.value).toBe(50_000);
  });
});
