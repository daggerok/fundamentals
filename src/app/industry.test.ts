/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { industryKind, industryOfSic, isReitFacts, sicName } from './industry';

describe('industry of a SIC code', () => {
  test('banks 6020-6199 and the broker codes, insurers 6300-6411, REITs 6798, utilities 4900-4991', () => {
    expect(industryOfSic('6021')).toBe('bank'); // JPM, national commercial banks
    expect(industryOfSic('6022')).toBe('bank');
    expect(industryOfSic('6199')).toBe('bank'); // AXP, finance services
    expect(industryOfSic('6211')).toBe('bank'); // MS, GS: security brokers and dealers
    expect(industryOfSic('6311')).toBe('insurer'); // MET, life insurance
    expect(industryOfSic('6324')).toBe('insurer'); // UNH, hospital and medical service plans
    expect(industryOfSic('6411')).toBe('insurer');
    expect(industryOfSic('6798')).toBe('reit'); // O, PLD
    expect(industryOfSic('4911')).toBe('utility'); // NEE, electric services
    expect(industryOfSic('4991')).toBe('utility');
  });

  test('the codes around the ranges are industrial; no code is undefined', () => {
    // 6221: commodity trusts (SGOL, SIVR, DBA), no lenders
    for (const code of ['6019', '6200', '6221', '6282', '6299', '6412', '6799', '4899', '4992', '3571', '7389']) expect(industryOfSic(code)).toBeNull();
    for (const code of [undefined, null, '', ' ', 'abc', '60211', 6021.5]) expect(industryOfSic(code)).toBeUndefined();
  });
});

const year = (val: number) => ({ accn: 'a', start: '2025-01-01', end: '2025-12-31', val, form: '10-K' });
const at = (val: number, accn = 'a', end = '2025-12-31') => ({ accn, end, val, form: '10-K' });

describe('a REIT by its tags', () => {
  test('real estate investment property of at least half of the total assets of the same filing and date', () => {
    const facts = (property: object[], assets: object[]) => ({ 'us-gaap': { RealEstateInvestmentPropertyNet: { units: { USD: property } }, Assets: { units: { USD: assets } } } });
    expect(isReitFacts(facts([at(40_000)], [at(68_000)]))).toBe(true);
    expect(isReitFacts(facts([at(10_000)], [at(68_000)]))).toBe(false);
    // another filing or date does not count
    expect(isReitFacts(facts([at(40_000, 'b')], [at(68_000)]))).toBe(false);
    expect(isReitFacts(facts([at(40_000, 'a', '2024-12-31')], [at(68_000)]))).toBe(false);
    expect(isReitFacts({ 'us-gaap': {} })).toBe(false);
    expect(isReitFacts(null)).toBe(false);
  });
});

describe('industryKind: the SIC code first, the tags of the facts second', () => {
  const REVENUE = ['Revenues'];
  const bankTags = { 'us-gaap': { NoninterestIncome: { units: { USD: [year(28_000)] } } } };
  test('a SIC code decides even against the tags', () => {
    expect(industryKind('6021', bankTags, REVENUE)).toEqual({ kind: 'bank', by: 'sic', sic: 6021 });
    expect(industryKind('7389', bankTags, REVENUE)).toEqual({ kind: null, by: 'sic', sic: 7389 });
    expect(industryKind('4911', bankTags, REVENUE)).toEqual({ kind: 'utility', by: 'sic', sic: 4911 });
    expect(industryKind('6798', { 'us-gaap': {} }, REVENUE)).toEqual({ kind: 'reit', by: 'sic', sic: 6798 });
  });

  test('a bank or insurer code needs one row of its statements in the facts, else the company stays industrial', () => {
    const one = (concept: string) => ({ 'us-gaap': { [concept]: { units: { USD: [year(1)] } } } });
    // BLK under the broker code, AON under the insurance broker code, BRK-B under its insurer code: none of the rows
    expect(industryKind('6211', { 'us-gaap': {} }, REVENUE)).toEqual({ kind: null, by: 'sic', sic: 6211 });
    expect(industryKind('6411', { 'us-gaap': {} }, REVENUE)).toEqual({ kind: null, by: 'sic', sic: 6411 });
    // HOOD: net interest income alone is a revenue line of a broker, not a bank
    expect(industryKind('6211', one('InterestIncomeExpenseNet'), REVENUE).kind).toBeNull();
    // DAVE: a provision for loan losses alone is a fintech lender; BRK-B: property and casualty claims alone
    expect(industryKind('6199', one('ProvisionForLoanAndLeaseLosses'), REVENUE).kind).toBeNull();
    expect(industryKind('6331', one('IncurredClaimsPropertyCasualtyAndLiability'), REVENUE).kind).toBeNull();
    // SCHW: deposits; noninterest expense or income confirm too
    for (const concept of ['Deposits', 'NoninterestExpense', 'NoninterestIncome']) expect(industryKind('6211', one(concept), REVENUE).kind).toBe('bank');
    // ITIC: a title insurer tags benefits and claims, not premiums
    for (const concept of ['PremiumsEarnedNet', 'PolicyholderBenefitsAndClaimsIncurredNet', 'PolicyholderBenefitsAndClaimsIncurredHealthCare']) expect(industryKind('6361', one(concept), REVENUE).kind).toBe('insurer');
    // an insurer tag does not confirm a bank
    expect(industryKind('6021', one('PremiumsEarnedNet'), REVENUE).kind).toBeNull();
  });

  test('without a SIC code (LIVE mode) the tags decide: bank, insurer, REIT, else industrial', () => {
    expect(industryKind(undefined, bankTags, REVENUE)).toEqual({ kind: 'bank', by: 'tags' });
    const insurer = { 'us-gaap': { PremiumsEarnedNet: { units: { USD: [year(45_000)] } }, Revenues: { units: { USD: [year(70_000)] } } } };
    expect(industryKind(undefined, insurer, REVENUE)).toEqual({ kind: 'insurer', by: 'tags' });
    const reit = { 'us-gaap': { RealEstateInvestmentPropertyNet: { units: { USD: [at(40_000)] } }, Assets: { units: { USD: [at(68_000)] } } } };
    expect(industryKind('', reit, REVENUE)).toEqual({ kind: 'reit', by: 'tags' });
    expect(industryKind(undefined, { 'us-gaap': {} }, REVENUE)).toEqual({ kind: null, by: null });
  });
});

test('sicName: the SEC description as a sentence', () => {
  expect(sicName('NATIONAL COMMERCIAL BANKS')).toBe('National commercial banks');
  expect(sicName('  REAL ESTATE  INVESTMENT TRUSTS ')).toBe('Real estate investment trusts');
  expect(sicName('')).toBe('');
  expect(sicName(undefined)).toBe('');
});
