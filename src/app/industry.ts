/// <reference lib="esnext" />
// Which statements a company gets (financial review F17, UI review step 3): a bank, an insurer, a REIT and a utility read
// differently from an industrial company. The SIC code of the company's SEC record decides first (the fetcher stores it
// in the cache wrapper); without one (LIVE mode, a file fetched before SIC was stored) the tags of the facts decide:
// noninterest income for a bank, net premiums earned for an insurer (app/metrics.ts financialKind), real estate held for
// investment for a REIT. Utilities have no tag of their own and need the SIC code. A bank or insurer code whose facts
// carry none of the rows of its statements stays industrial: an asset manager under the broker code (BLK), an insurance
// broker (AON), a conglomerate under its insurer code (BRK-B) report like an industrial company. Pure rules, no React
import { INDUSTRY_CON, PART_CON } from '../concepts';
import { financialKind } from './metrics';

export type Industry = 'bank' | 'insurer' | 'reit' | 'utility';
/** the industry and what decided it: the SIC code, the tags of the facts, or nothing (an industrial company) */
export type IndustryKind = { kind: Industry | null; by: 'sic' | 'tags' | null; sic?: number };

/**
 * security brokers and dealers (6211): a balance sheet of a bank (MS, GS, SCHW, IBKR). Commodity brokers (6221) are left
 * out: in the cache they are gold, silver and farm commodity trusts (SGOL, SIVR, IAUM, DBA), not lenders
 */
export const BROKER_SIC = new Set([6211]);

/**
 * The industry of a SIC code: banks, savings institutions and credit agencies 6020-6199 and the broker codes, insurers
 * 6300-6411 (carriers, agents and brokers), REITs 6798, electric, gas and water utilities 4900-4991; null for any other
 * code (an industrial company); undefined when there is no code
 */
export function industryOfSic(sic: unknown): Industry | null | undefined {
  const code = typeof sic === 'number' ? sic : typeof sic === 'string' && /^\d{4}$/.test(sic.trim()) ? Number(sic) : NaN;
  if (!Number.isInteger(code)) return undefined;
  if ((code >= 6020 && code <= 6199) || BROKER_SIC.has(code)) return 'bank';
  if (code >= 6300 && code <= 6411) return 'insurer';
  if (code === 6798) return 'reit';
  if (code >= 4900 && code <= 4991) return 'utility';
  return null;
}

/**
 * Real estate held for investment of at least this share of total assets at the same balance date and filing makes a
 * REIT without a SIC code: rental property is most of what a REIT owns, a hotel or a retailer that owns its stores
 * books it as PP&E
 */
export const REIT_ASSET_SHARE = 0.5;

/** the positive values of one concept at balance dates, in every taxonomy and unit, keyed by filing and date */
function instants(facts: any, concept: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const taxonomy of Object.values<any>(facts || {})) {
    for (const rows of Object.values<any>(taxonomy?.[concept]?.units || {})) {
      for (const row of Array.isArray(rows) ? rows : []) {
        if (typeof row?.val !== 'number' || !(row.val > 0) || row.start || !row.end) continue;
        out.set(`${row.accn}|${row.end}`, row.val);
      }
    }
  }
  return out;
}

/** a REIT by its tags: real estate investment property (net) of at least REIT_ASSET_SHARE of total assets */
export function isReitFacts(facts: any): boolean {
  const assets = instants(facts, 'Assets');
  for (const [slot, property] of instants(facts, 'RealEstateInvestmentPropertyNet')) {
    const total = assets.get(slot);
    if (total && property >= total * REIT_ASSET_SHARE) return true;
  }
  return false;
}

/**
 * The tags that confirm the statements of a bank or an insurer. A bank: noninterest income or expense or deposits, the
 * lines of a bank's own statements (net interest income alone is a revenue line of brokers and fintechs too: HOOD; a
 * provision for loan losses an add-back of a fintech lender: DAVE). An insurer: net premiums earned or policyholder
 * benefits and claims (property and casualty claims alone: BRK-B tagged them until 2017 beside its other businesses)
 */
export const CONFIRMING_TAGS: Record<'bank' | 'insurer', string[]> = {
  bank: [...PART_CON.noninterestIncome, ...INDUSTRY_CON.noninterestExpense, ...INDUSTRY_CON.deposits],
  insurer: [...PART_CON.premiumsEarned, 'PolicyholderBenefitsAndClaimsIncurredNet', 'PolicyholderBenefitsAndClaimsIncurredHealthCare'],
};

/** a value of any of the concepts, in any taxonomy, unit or period */
function tagged(facts: any, concepts: string[]): boolean {
  return Object.values<any>(facts || {}).some((taxonomy) =>
    concepts.some((concept) => Object.values<any>(taxonomy?.[concept]?.units || {}).some((rows) => Array.isArray(rows) && rows.some((row) => typeof row?.val === 'number'))),
  );
}

/**
 * The industry of a company: its SIC code first (a bank or insurer code only with one of the CONFIRMING_TAGS in its
 * facts, else industrial), else the tags of its facts (bank, insurer, REIT)
 */
export function industryKind(sic: unknown, facts: any, revenueConcepts: string[]): IndustryKind {
  const bySic = industryOfSic(sic);
  if (bySic !== undefined) {
    const confirmed = bySic !== 'bank' && bySic !== 'insurer' ? bySic : tagged(facts, CONFIRMING_TAGS[bySic]) ? bySic : null;
    return { kind: confirmed, by: 'sic', sic: Number(sic) };
  }
  const financial = financialKind(facts, revenueConcepts);
  if (financial) return { kind: financial, by: 'tags' };
  if (isReitFacts(facts)) return { kind: 'reit', by: 'tags' };
  return { kind: null, by: null };
}

/** a SIC description as a sentence: "NATIONAL COMMERCIAL BANKS" -> "National commercial banks" */
export function sicName(description: unknown): string {
  const text = typeof description === 'string' ? description.trim().replace(/\s+/g, ' ') : '';
  if (!text) return '';
  const lower = text.toLowerCase();
  return lower[0]!.toUpperCase() + lower.slice(1);
}
