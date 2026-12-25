import { KEPT_CONCEPTS } from './concepts';
export type DataMode = 'Y' | 'Q' | 'I';

export type ExtractedFact = Record<string, any> & {
  _periodKey: string;
  /** Date-based label; periodLabels() turns Q mode keys into fiscal labels. */
  _periodLabel: string;
  /** fy/fp of the filing that reports this period as its own, null when no such filing is in the data. */
  _fiscal: { fy: number; fp: string } | null;
  /** True for a quarter computed as the difference of two totals (10-Q year-to-date, Q4) or a value built from other rows. */
  _derived: boolean;
  /**
   * The totals a derived quarter is the difference of: `ytd` minus `minus` for a 10-Q quarter, `fy` minus `minus`
   * (the nine months) for a Q4 (deriveQ4); `netIncome` over `shares` for a Q4 EPS (withQ4Eps in concepts.ts).
   */
  _derivedFrom?: Record<string, { start?: string; end: string; accn?: string }>;
  _taxonomy: string;
  _concept: string;
  _secUnit: string;
  _currency: string | null;
  /** Other `maxOf` aliases of the same filing and period that are clearly larger than `val`. */
  _otherTags?: Array<{ concept: string; val: number }>;
};

export type ReportingInfo = {
  availableTaxonomies: string[];
  availableForms: string[];
  availableCurrencies: string[];
  usedTaxonomies: string[];
  usedForms: string[];
  usedCurrencies: string[];
};

export type CurrencyPreference = {
  /** Prefer SEC-provided USD units for the same recognized metric. No FX conversion. */
  preferUsd?: boolean;
  /** Issuer/reporting currency to prefer when USD preference is disabled or unavailable. */
  preferredCurrency?: string | null;
};

export type ExtractOptions = {
  /**
   * Concepts that may be subsets of one another (revenue): for a period the newest filing that
   * reports any of them wins, then its `totalFirst` concept, else its largest value is taken.
   * They rank before the other keys.
   */
  maxOf?: string[];
  /**
   * Concepts of `maxOf` that are the filing's reported total when it tags them with a value of
   * at least half of its largest alias, even when that alias is larger: MA tags gross revenue
   * before rebates as RevenueFromContractWithCustomerExcludingAssessedTax and the reported net
   * revenue as Revenues. Below half it is a part or a scale error (PG FY2012 Revenues 28,400 next
   * to SalesRevenueNet 82,006; FINV tags Revenues in thousands), and the largest alias wins.
   */
  totalFirst?: string[];
  /**
   * Take every tagged value as its absolute amount before periods and year-to-date differences
   * are built. For payment concepts whose sign is not meaningful: IDR FY2016-FY2018, ASM and
   * PAGS tag capital expenditure as a negative payment, and FCF = OCF - CapEx then added it.
   */
  absolute?: boolean;
  /**
   * Concepts of `keys` that only fill a period the other concepts leave empty, reported or derived.
   * Without it a reported fact of a later alias beats a derived quarter of an earlier one: TXN
   * 2021 Q2 CapEx was PaymentsToAcquireProductiveAssets 900 (a fab purchase) instead of 386.
   */
  fallbackOnly?: string[];
  /**
   * A value below this share of another concept of `keys` that the same filing tags for the same period and unit is a
   * part of that total, not the total, and is left out: CAT FY2024 CostOfGoodsAndServicesSold 33 next to CostOfRevenue
   * 40,199 in the same 10-K, BE 21 next to 1,069. Like `totalFirst` for revenue (TOTAL_FIRST_MIN_SHARE).
   * Only a concept later in `keys` counts as that total: an earlier one wins the period anyway, and the part is still
   * needed for the Q4 of its own quarters (SPGI: Depreciation 110 next to 1,179 of the year, the 10-Qs tag only Depreciation).
   */
  partBelow?: number;
  /** Facts of `keys` this company tags for another line, not read at all (NOT_DEPRECIATION in concepts.ts). */
  exclude?: ExcludedFacts[];
  /**
   * The order of `keys` decides before reported or derived: a quarter derived from the year-to-date totals of the full
   * tag beats a reported quarter of a narrow one. AMGN 2026 Q3: DepreciationDepletionAndAmortization 3,350 - 2,228 =
   * 1,122, not DepreciationAndAmortization 233.
   */
  derivedByConcept?: boolean;
};

/** The facts of one concept, all of them or only those of one form or of the filings of a time span. */
export type ExcludedFacts = {
  concept: string;
  /** Only the filings of this form and its amendments: 10-K. */
  form?: string;
  /** Only the filings of this day (YYYY-MM-DD) and later. */
  filedFrom?: string;
  /** Only the filings before this day. */
  filedBefore?: string;
};

function isExcluded(concept: string, row: any, exclude: ExcludedFacts[] = []): boolean {
  const filed = String(row.filed || '');
  return exclude.some(
    (item) =>
      item.concept === concept &&
      (!item.form || String(row.form || '').replace(/\/A$/, '') === item.form) &&
      (!item.filedFrom || filed >= item.filedFrom) &&
      (!item.filedBefore || filed < item.filedBefore),
  );
}

/** Another tag of the winning filing that is this much larger than the chosen value is shown as a warning. */
const OTHER_TAG_SPREAD = 0.05;
/** A `totalFirst` value below this share of the filing's largest alias is not the total. */
const TOTAL_FIRST_MIN_SHARE = 0.5;

/** A quarter restated by less than this share is a rounding, not the amount of another quarter. */
const OTHER_QUARTER_MIN = 0.05;
/** A year-to-date difference proves a quarter when it is this close: totals are rounded to thousands or millions. */
const YTD_MATCH = 0.005;
/** The same quarter a year apart: 52 or 53 weeks between the ends, give or take the days of a month end. */
const YEAR_APART_DAYS = { min: 354, max: 375 };

/**
 * Rows without the quarters a later filing gives the amount of another quarter: the 10-Q LPX filed on 2024-05-08 tags
 * its NetIncomeLoss of 2022 Q3 with 21M, the amount of 2023 Q1, two filings before it have 226M. The newest filing wins
 * a period, so the wrong amount was shown. A row goes only when all three signs are there:
 * - its amount is the one of another quarter in the same filing, or of the same quarter a year away in any filing
 *   (T: the 10-K of 2020 tags the quarters of 2017 with the amounts of 2018)
 * - the year-to-date totals around the quarter give the first filed amount and never the new one (1,094 - 868 = 226)
 * - the filing does not restate the total to date that ends with the quarter: AWI sold its flooring business, its 10-Q of
 *   2016 gives 91.5 for both second quarters, and 180.6 instead of 287.4 for the first half, a real restatement
 * The first sign alone is not enough: small round amounts repeat by chance, and GE restated its Depreciation of 2015 Q1
 * for real, there the totals follow the new amount.
 */
function withoutOtherQuarters(rows: any[], unit: string): any[] {
  if (unit.includes('/') || !currencyFromUnit(unit)) return rows;
  const amounts = rows.filter((row) => typeof row.val === 'number' && row.start && row.end);
  const quarters = new Map<string, any[]>();
  for (const row of amounts) if (isQuarterLong(row)) quarters.set(row.end, [...(quarters.get(row.end) || []), row]);

  const wrong = new Set<any>();
  for (const [end, reports] of quarters) {
    const first = reports.reduce((best, row) => (String(row.filed || '') < String(best.filed || '') ? row : best));
    const later = reports.filter(
      (row) => row.val !== 0 && String(row.filed || '') > String(first.filed || '') && Math.abs(change(first, row)) >= OTHER_QUARTER_MIN,
    );
    if (!later.length) continue;
    const proven = quarterFromTotals(first, amounts);
    const agrees = (val: number) => proven.some((amount) => Math.abs(amount - val) <= Math.abs(val) * YTD_MATCH);
    if (!agrees(first.val)) continue;
    for (const row of later) {
      const ofOtherQuarter = [...quarters].some(
        ([otherEnd, others]) =>
          otherEnd !== end &&
          others.some(
            (other) =>
              other.val === row.val &&
              (filingId(other) === filingId(row) || within(Math.abs(daysBetween(end, otherEnd)), YEAR_APART_DAYS)),
          ),
      );
      if (ofOtherQuarter && !agrees(row.val) && !restatesTotal(row, amounts)) wrong.add(row);
    }
  }
  return wrong.size ? rows.filter((row) => !wrong.has(row)) : rows;
}

/** The filing of `quarter` gives a longer total to the same end another amount than an earlier filing did. */
function restatesTotal(quarter: any, rows: any[]): boolean {
  const totals = rows.filter((row) => row.end === quarter.end && !isQuarterLong(row));
  return totals.some(
    (total) =>
      filingId(total) === filingId(quarter) &&
      totals.some(
        (earlier) =>
          earlier.start === total.start &&
          String(earlier.filed || '') < String(total.filed || '') &&
          Math.abs(earlier.val - total.val) > Math.abs(earlier.val) * YTD_MATCH,
      ),
  );
}

/** Every amount the year-to-date totals of any filing give for `quarter`: nine months less the half year, or the half year less its other quarter. */
function quarterFromTotals(quarter: any, rows: any[]): number[] {
  const found: number[] = [];
  const less = (total: any, part: any) => found.push(total.val - part.val);
  for (const total of rows) {
    const days = durationDays(total)!;
    if (days <= QUARTER_DAYS.max || days > NINE_MONTH_DAYS.max) continue;
    if (total.end === quarter.end) {
      for (const part of rows) {
        if (part.start === total.start && durationDays(part)! >= QUARTER_DAYS.min && within(daysBetween(part.end, total.end), QUARTER_DAYS)) less(total, part);
      }
    } else if (total.start === quarter.start && days <= HALF_YEAR_DAYS.max) {
      for (const part of rows) if (part.end === total.end && isQuarterLong(part)) less(total, part);
    }
  }
  return found;
}

/** The same period of the same filing in the same unit. */
const filingSlot = (unit: string, row: any) => `${unit}|${filingId(row)}|${row.start || ''}|${row.end}`;

/** What a filing that tags a concept next to its total says about a period: below `floor` the value is a part. */
type PartVerdict = { filed: string; floor: number };

/** Keeps the verdict of the newest filing. */
function keepNewest(verdicts: Map<string, PartVerdict>, slot: string, filed: string, floor: number): void {
  const seen = verdicts.get(slot);
  if (!seen || filed > seen.filed || (filed === seen.filed && floor > seen.floor)) verdicts.set(slot, { filed, floor });
}

/**
 * ExtractOptions.partBelow: drops each row whose value is below `share` of a positive value a concept later in
 * `keys` tags for the same filing, period and unit. What the newest filing with both proves holds for the same concept
 * and period in every other filing: LPX tags DepreciationAndAmortization 3.2 for 2017 alone, the next 10-Ks 3.0 next to
 * the full 123. The newest, because a total can be restated: CNS tagged 12.0 for the nine months of 2021 next to 3.2, a
 * year later 4.3. Candidates left with no rows are removed.
 */
function dropParts(candidates: UnitCandidate[], keys: string[], share: number): void {
  const tagged = new Map<string, Map<string, number>>();
  for (const { concept, unit, rows } of candidates) {
    for (const row of rows) {
      if (typeof row.val !== 'number' || row.val <= 0) continue;
      const slot = filingSlot(unit, row);
      const byConcept = tagged.get(slot) || new Map<string, number>();
      byConcept.set(concept, Math.max(byConcept.get(concept) ?? 0, row.val));
      tagged.set(slot, byConcept);
    }
  }
  const verdicts = new Map<string, PartVerdict>();
  const partSlot = ({ concept, unit }: UnitCandidate, row: any) => `${concept}|${unit}|${row.start || ''}|${row.end}`;
  const ownFloor = ({ concept, unit }: UnitCandidate, row: any) => {
    let floor = 0;
    tagged.get(filingSlot(unit, row))?.forEach((val, other) => {
      if (keys.indexOf(other) > keys.indexOf(concept)) floor = Math.max(floor, val * share);
    });
    return floor;
  };
  for (const candidate of candidates) {
    for (const row of candidate.rows) {
      const floor = ownFloor(candidate, row);
      if (floor > 0) keepNewest(verdicts, partSlot(candidate, row), String(row.filed || ''), floor);
    }
  }
  const isPart = (candidate: UnitCandidate, row: any) =>
    [ownFloor(candidate, row), verdicts.get(partSlot(candidate, row))?.floor ?? 0].some((floor) => floor > 0 && Number(row.val) < floor);
  // decided for all before any row goes: the total of one row can itself be a part
  const kept = candidates.map((candidate) => candidate.rows.filter((row) => !isPart(candidate, row)));
  for (let i = candidates.length - 1; i >= 0; i--) {
    candidates[i].rows = kept[i];
    if (!kept[i].length) candidates.splice(i, 1);
  }
}

/** `total`: the year-to-date total a derived quarter is a part of. */
type Entry = { row: any; info: PeriodInfo; candidate: UnitCandidate; derived: boolean; q4?: boolean; total?: number };

/**
 * ExtractOptions.partBelow for the quarters: a quarter below `share` of what the same filing gives for it under the
 * same or a later concept, reported or as the difference of its year-to-date totals, is a part or a wrong fact. CPRT
 * 2026 Q2 tags 8.6 for the quarter, its six months less the first quarter are 55.4. Like dropParts the newest filing
 * with both decides for the others. A difference above its own total is no proof (CAT 2008 Q3: 28,349 less a six months
 * total tagged -18,645). A derived Q4 is left alone.
 */
function withoutPartQuarters(entries: Entry[], keys: string[], share: number): Entry[] {
  const filingSlotOf = ({ row, info }: Entry) => `${filingId(row)}|${info.key}`;
  const conceptSlotOf = ({ candidate, info }: Entry) => `${candidate.concept}|${info.key}`;
  const bySlot = new Map<string, Entry[]>();
  const quarters = entries.filter((entry) => !entry.q4 && isQuarterLong(entry.row));
  for (const entry of quarters) bySlot.set(filingSlotOf(entry), [...(bySlot.get(filingSlotOf(entry)) || []), entry]);
  const ownFloor = (entry: Entry) =>
    bySlot.get(filingSlotOf(entry))!.reduce((floor, other) => {
      const { concept } = other.candidate;
      const proof =
        other !== entry &&
        keys.indexOf(concept) >= keys.indexOf(entry.candidate.concept) &&
        other.row.val > 0 &&
        (other.total === undefined || other.row.val <= other.total);
      return proof ? Math.max(floor, other.row.val * share) : floor;
    }, 0);
  const floors = new Map(quarters.map((entry) => [entry, ownFloor(entry)]));
  const verdicts = new Map<string, PartVerdict>();
  floors.forEach((floor, entry) => {
    if (floor > 0) keepNewest(verdicts, conceptSlotOf(entry), String(entry.row.filed || ''), floor);
  });
  const isPart = (entry: Entry) =>
    [floors.get(entry) ?? 0, verdicts.get(conceptSlotOf(entry))?.floor ?? 0].some((floor) => floor > 0 && Number(entry.row.val) < floor);
  return entries.filter((entry) => !floors.has(entry) || !isPart(entry));
}

/**
 * Return the taxonomy map from either a raw SEC companyfacts response or the
 * repository's data/fundamentals/{TICKER}.json cache wrapper. SEC companyfacts responses do
 * not include a ticker/symbol; callers attach that metadata from the ticker map.
 */
export function normalizeFacts(raw: any): any {
  if (!raw) return null;
  return withOneEndPerPeriod(raw.facts && typeof raw.facts === 'object' ? raw.facts : raw);
}

/** Two ends this close are one period dated in two ways: the next period end is a quarter away. */
const SAME_END_DAYS = 2;

const oneEndCache = new WeakMap<object, any>();

/**
 * The facts with one end date per period. A later filing can date the same period a day or two apart: DPZ closed fiscal
 * 2022 on 2023-01-01, its 10-K for 2024 says 2022-12-31, which made two columns of one year and left the growth of 2023
 * empty; EXEL moved every period from calendar to 52/53-week dates in its 10-K for 2017. The date with more rows stays
 * (the later one when equal), so it can differ from the date of a single filing by a day or two.
 *
 * Starts follow, because deriveQuarters and q4Rows match them exactly: the day after a replaced end, and the start of
 * the same period when the filings differ on it too (DPZ: 2022-01-01 and 2022-01-03). The rows given are not changed;
 * without such a pair the same object comes back.
 */
function withOneEndPerPeriod(facts: any): any {
  if (!facts || typeof facts !== 'object' || Array.isArray(facts)) return facts;
  const cached = oneEndCache.get(facts);
  if (cached) return cached;
  const ends = replacedEnds(facts);
  const result = ends.size ? withDates(facts, ends, replacedStarts(facts, ends)) : facts;
  oneEndCache.set(facts, result);
  oneEndCache.set(result, result);
  return result;
}

/** Call `visit` for each row; `structure` limits it to the concepts that define periods (isStructureConcept). */
function eachRow(facts: any, structure: boolean, visit: (row: any) => void): void {
  for (const taxonomy of Object.values(facts) as any[]) {
    if (!taxonomy || typeof taxonomy !== 'object') continue;
    for (const [concept, fact] of Object.entries(taxonomy) as Array<[string, any]>) {
      if (structure && !isStructureConcept(concept)) continue;
      for (const rows of Object.values(fact?.units || {})) {
        if (Array.isArray(rows)) for (const row of rows) if (row?.end) visit(row);
      }
    }
  }
}

/** Which of the reported lengths a duration has: a quarter, half a year, nine months or a year. */
function lengthOf(row: any): number {
  const days = durationDays(row);
  return [QUARTER_DAYS, HALF_YEAR_DAYS, NINE_MONTH_DAYS, ANNUAL_DAYS].findIndex((range) => within(days, range));
}

/** Of two dates for one thing: the one with more rows, the later one when equal. */
const preferred = (a: string, b: string, count: (date: string) => number) =>
  count(a) === count(b) ? (a > b ? a : b) : count(a) > count(b) ? a : b;

/** Replaced end -> the end that stays: at most SAME_END_DAYS apart, and both close a period of the same length. */
function replacedEnds(facts: any): Map<string, string> {
  const seen = new Map<string, { rows: number; lengths: Set<number> }>();
  eachRow(facts, true, (row) => {
    const end = String(row.end);
    if (!seen.has(end)) seen.set(end, { rows: 0, lengths: new Set() });
    const entry = seen.get(end)!;
    entry.rows++;
    const length = lengthOf(row);
    if (length >= 0) entry.lengths.add(length);
  });
  const replaced = new Map<string, string>();
  const closing = [...seen.keys()].filter((end) => seen.get(end)!.lengths.size).sort();
  let kept = closing[0];
  for (const end of closing.slice(1)) {
    const shared = [...seen.get(end)!.lengths].some((length) => seen.get(kept)!.lengths.has(length));
    if (!shared || daysBetween(kept, end) > SAME_END_DAYS) {
      kept = end;
      continue;
    }
    const stays = preferred(kept, end, (date) => seen.get(date)!.rows);
    const goes = stays === end ? kept : end;
    for (const [from, to] of replaced) if (to === goes) replaced.set(from, stays);
    replaced.set(goes, stays);
    kept = stays;
  }
  return replaced;
}

/** Replaced start -> the start that stays, for the ends of replacedEnds. */
function replacedStarts(facts: any, ends: Map<string, string>): Map<string, string> {
  const next = new Map([...ends].map(([from, to]) => [addDays(from, 1), addDays(to, 1)]));
  const merged = new Set(ends.values());
  const periods = new Map<string, Map<string, number>>();
  eachRow(facts, true, (row) => {
    const end = ends.get(row.end) ?? row.end;
    const length = lengthOf(row);
    if (length < 0 || !merged.has(end)) return;
    const key = `${end}|${length}`;
    if (!periods.has(key)) periods.set(key, new Map());
    const start = next.get(row.start) ?? row.start;
    periods.get(key)!.set(start, (periods.get(key)!.get(start) || 0) + 1);
  });
  const replaced = new Map(next);
  for (const starts of periods.values()) {
    const stays = [...starts.keys()].reduce((a, b) => preferred(a, b, (date) => starts.get(date)!));
    for (const start of starts.keys()) {
      if (start === stays || Math.abs(daysBetween(start, stays)) > SAME_END_DAYS) continue;
      for (const [from, to] of replaced) if (to === start) replaced.set(from, stays);
      replaced.set(start, stays);
    }
  }
  return replaced;
}

/** A copy of the facts with the dates replaced; whatever has no such date is shared with the original. */
function withDates(facts: any, ends: Map<string, string>, starts: Map<string, string>): any {
  const mapValues = (object: any, change: (value: any) => any) =>
    object && typeof object === 'object' && !Array.isArray(object)
      ? Object.fromEntries(Object.entries(object).map(([key, value]) => [key, change(value)]))
      : object;
  const dated = (row: any) => {
    const end = ends.get(row?.end) ?? row?.end;
    const start = starts.get(row?.start) ?? row?.start;
    return end === row?.end && start === row?.start ? row : { ...row, end, ...(start ? { start } : {}) };
  };
  return mapValues(facts, (taxonomy) =>
    mapValues(taxonomy, (fact) =>
      fact?.units ? { ...fact, units: mapValues(fact.units, (rows) => (Array.isArray(rows) ? rows.map(dated) : rows)) } : fact,
    ),
  );
}

function taxonomyEntries(facts: any): Array<[string, any]> {
  const normalized = normalizeFacts(facts);
  if (!normalized || typeof normalized !== 'object' || Array.isArray(normalized)) return [];

  const entries = Object.entries(normalized).filter(
    ([, taxonomy]) => taxonomy && typeof taxonomy === 'object' && !Array.isArray(taxonomy),
  ) as Array<[string, any]>;
  const priority: Record<string, number> = { 'us-gaap': 0, 'ifrs-full': 1 };
  return entries.sort(
    ([a], [b]) => (priority[a] ?? 10) - (priority[b] ?? 10) || a.localeCompare(b),
  );
}

/** Accept any non-empty SEC fact taxonomy, not only us-gaap/ifrs-full. */
export function hasUsableFacts(raw: any): boolean {
  return taxonomyEntries(raw).some(([, taxonomy]) =>
    Object.values(taxonomy).some((fact: any) =>
      Object.values(fact?.units || {}).some((rows) => Array.isArray(rows) && rows.length > 0),
    ),
  );
}

/** Resolve ./data/fundamentals next to the deployed app, including GitHub Pages subpaths. */
export function staticDataUrl(fileName: string, baseUri: string): string {
  const appBase = new URL('.', baseUri);
  return new URL(`./data/fundamentals/${encodeURIComponent(fileName)}`, appBase).toString();
}

function baseForm(form: unknown): string {
  return String(form || '').replace(/\/A$/, '');
}

const ANNUAL_FORMS = new Set(['10-K', '20-F', '40-F']);
const DAY_MS = 86_400_000;
/** A quarter is about 13 weeks (91 days); a fiscal year is 52 or 53 weeks. */
const QUARTER_DAYS = { min: 70, max: 120 }; // 12 to 17 weeks: KR's first quarter has 16
const ANNUAL_DAYS = { min: 340, max: 380 };
/** Three quarters to date: 36 to 40 weeks (KR 16 + 12 + 12, COST 12 + 12 + 12). */
const NINE_MONTH_DAYS = { min: 240, max: 300 };

/**
 * The form alone decides: some 10-Ks tag their facts fp Q4 (CDE FY2016, MA FY2017), and the
 * 52/53-week duration test and `annualEnds` already tell annual facts from the rest.
 */
function isAnnualFiling(row: any): boolean {
  return ANNUAL_FORMS.has(baseForm(row?.form));
}

function isQuarterlyFiling(row: any): boolean {
  return baseForm(row?.form) === '10-Q';
}

function isInterimFiling(row: any): boolean {
  return baseForm(row?.form) === '6-K';
}

/** Days between start and end of a duration fact, null for an instant (balance sheet) fact. */
function durationDays(row: any): number | null {
  if (!row?.start || !row?.end) return null;
  const days = (Date.parse(row.end) - Date.parse(row.start)) / DAY_MS;
  return Number.isFinite(days) ? days : null;
}

const within = (days: number | null, range: { min: number; max: number }) =>
  days != null && days >= range.min && days <= range.max;

/** A duration of one quarter (12 to 17 weeks): an instant or a longer period is not. */
export function isQuarterLong(row: any): boolean {
  return within(durationDays(row), QUARTER_DAYS);
}

/** One SEC filing: rows without an accession number (hand-made fixtures) group by form and filed date. */
export function filingId(row: any): string {
  return String(row?.accn || `${row?.form}|${row?.filed}`);
}

/**
 * Calendar year of a period end. A 52/53-week year that ends in the first days of
 * January (JNJ 2023-01-01) belongs to the year before, so two such years never share a label.
 */
function endYear(end: string): string {
  const year = Number(end.slice(0, 4));
  return end.slice(5, 7) === '01' && Number(end.slice(8, 10)) <= 14 ? String(year - 1) : String(year);
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

type FilingIndex = {
  /** Filing -> its own period end: the latest end of its duration facts (instants if it has none). */
  periodEnd: Map<string, string>;
  /** Annual filing -> ends of its 52/53-week durations (current year and comparatives). */
  annualEnds: Map<string, Set<string>>;
  /** 6-K period end -> starts of the durations that end there (3 months, half year, ...). */
  interimStarts: Map<string, Set<string>>;
  /** The company files 10-Qs: only then Q mode has a Q4 column next to each fiscal year. */
  quarterly: boolean;
};

let structureConcepts: ReadonlySet<string> | null = null;

/**
 * A concept the dashboard reads by name (KEPT_CONCEPTS). Only these define the structure of a filing: its own period
 * end, the year ends of an annual filing and its split basis (filingIndex, shareScales). The cache also holds alias
 * candidates and a LIVE response every concept SEC has; they give values, never structure: HL's 10-Q for June 2013
 * tags DividendsCommonStock for 2013-08-01..2013-08-06, which moved the filing to August and emptied its balance sheet
 * column, and a typo in one CommonStockSharesIssued of IDR read as a 5-for-4 split.
 */
export function isStructureConcept(concept: string): boolean {
  structureConcepts ??= new Set(KEPT_CONCEPTS);
  return structureConcepts.has(concept);
}

const filingIndexCache = new WeakMap<object, FilingIndex>();

/** Facts across the kept concepts of the response (isStructureConcept), so all metrics agree on each filing's period. */
function filingIndex(facts: any): FilingIndex {
  const key = normalizeFacts(facts);
  const cached = key && typeof key === 'object' ? filingIndexCache.get(key) : undefined;
  if (cached) return cached;

  const durationEnd = new Map<string, string>();
  const instantEnd = new Map<string, string>();
  const annualEnds = new Map<string, Set<string>>();
  const interimStarts = new Map<string, Set<string>>();
  let quarterly = false;
  const later = (map: Map<string, string>, id: string, end: string) => {
    if (!map.has(id) || end > map.get(id)!) map.set(id, end);
  };
  for (const [, taxonomy] of taxonomyEntries(facts)) {
    for (const [concept, fact] of Object.entries(taxonomy) as Array<[string, any]>) {
      if (!isStructureConcept(concept)) continue;
      for (const rows of Object.values(fact?.units || {})) {
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          const end = String(row?.end || '');
          if (!end) continue;
          const id = filingId(row);
          const days = durationDays(row);
          if (isQuarterlyFiling(row)) quarterly = true;
          // a period that ends after the filing was filed is a forward figure, not the period it reports: PTC tags
          // InterestExpenseDebt for April to June 2023 in its 10-Q of March 2023 (filed 2023-05-03), which moved that
          // filing to June and emptied the balance sheet column of 2023 Q2
          if (row.filed && end > String(row.filed)) continue;
          if (days == null) {
            later(instantEnd, id, end);
            continue;
          }
          later(durationEnd, id, end);
          if (isAnnualFiling(row) && within(days, ANNUAL_DAYS)) {
            if (!annualEnds.has(id)) annualEnds.set(id, new Set());
            annualEnds.get(id)!.add(end);
          }
          if (isInterimFiling(row)) {
            if (!interimStarts.has(end)) interimStarts.set(end, new Set());
            interimStarts.get(end)!.add(String(row.start));
          }
        }
      }
    }
  }
  const periodEnd = new Map(instantEnd);
  for (const [id, end] of durationEnd) periodEnd.set(id, end);
  const index = { periodEnd, annualEnds, interimStarts, quarterly };
  if (key && typeof key === 'object') filingIndexCache.set(key, index);
  return index;
}

/** Stock split ratios: n-for-1 up to 50-for-1, and 5-for-4, 4-for-3, 3-for-2, 5-for-2. */
const SPLIT_RATIOS = [1.25, 4 / 3, 1.5, 2.5, ...Array.from({ length: 49 }, (_, i) => i + 2)];

/**
 * The split between two reports of one share count: 1 (none), a split ratio, or the inverse of
 * one (reverse split); null for anything else (a restatement, or a tagging error in thousands).
 */
function splitRatio(ratio: number): number | null {
  if (!Number.isFinite(ratio) || ratio <= 0) return null;
  if (Math.abs(ratio - 1) <= 0.005) return 1;
  const forward = ratio >= 1 ? ratio : 1 / ratio;
  const split = SPLIT_RATIOS.find((candidate) => Math.abs(forward - candidate) / candidate <= 0.005);
  if (!split) return null;
  return ratio >= 1 ? split : 1 / split;
}

const shareScaleCache = new WeakMap<object, Map<string, number>>();

/**
 * Filing -> factor that turns its share counts into the share basis of the newest filing
 * (NVDA: 10 for filings before the 2024 split, 40 before the 2021 split). A later filing
 * restates the share counts of the periods it repeats, so every share count that two filings
 * report for the same period votes for the ratio between their bases; a ratio that is not
 * 1 or a split ratio (n or n/2) is ignored. A filing that repeats nothing a newer filing
 * reports keeps the basis of the next newer filing. Only kept concepts vote (isStructureConcept).
 */
function shareScales(facts: any): Map<string, number> {
  const key = normalizeFacts(facts);
  const cached = key && typeof key === 'object' ? shareScaleCache.get(key) : undefined;
  if (cached) return cached;

  const filed = new Map<string, string>();
  const groups = new Map<string, Map<string, number>>();
  for (const [taxonomyName, taxonomy] of taxonomyEntries(facts)) {
    for (const [concept, fact] of Object.entries(taxonomy) as Array<[string, any]>) {
      const rows = fact?.units?.shares;
      if (!Array.isArray(rows) || !isStructureConcept(concept)) continue;
      for (const row of rows) {
        if (!row?.accn || !row?.end || typeof row.val !== 'number' || row.val <= 0) continue;
        filed.set(row.accn, String(row.filed || ''));
        const group = `${taxonomyName}|${concept}|${row.start || ''}|${row.end}`;
        if (!groups.has(group)) groups.set(group, new Map());
        groups.get(group)!.set(row.accn, row.val);
      }
    }
  }
  const groupsOf = new Map<string, Array<Map<string, number>>>();
  for (const group of groups.values()) {
    if (group.size < 2) continue;
    for (const accn of group.keys()) groupsOf.set(accn, [...(groupsOf.get(accn) || []), group]);
  }

  const scales = new Map<string, number>();
  const newestFirst = [...filed.keys()].sort(
    (a, b) => filed.get(b)!.localeCompare(filed.get(a)!) || b.localeCompare(a),
  );
  let previous = 1;
  for (const accn of newestFirst) {
    // One vote per share count (concept and period): its newest later report.
    const votes: number[] = [];
    for (const group of groupsOf.get(accn) || []) {
      const own = group.get(accn)!;
      const later = [...group.keys()]
        .filter((other) => scales.has(other) && filed.get(other)! > filed.get(accn)!)
        .sort((a, b) => filed.get(b)!.localeCompare(filed.get(a)!));
      for (const other of later) {
        const ratio = splitRatio(group.get(other)! / own);
        if (ratio == null) continue;
        votes.push(Number((scales.get(other)! * ratio).toPrecision(6)));
        break;
      }
    }
    // Ties keep the current basis; a new basis needs two agreeing votes or no disagreeing one.
    votes.sort((a, b) => Number(b === previous) - Number(a === previous));
    const voted = majority(votes);
    const agreeing = votes.filter((vote) => vote === voted).length;
    const unanimous = agreeing === votes.length;
    const scale = voted !== undefined && (voted === previous || agreeing >= 2 || unanimous) ? voted : previous;
    scales.set(accn, scale);
    previous = scale;
  }
  if (key && typeof key === 'object') shareScaleCache.set(key, scales);
  return scales;
}

/** Restate a share count or per-share value of an older filing in the newest share basis. */
function splitAdjusted(row: any, unit: string, scales: Map<string, number>): any {
  const scale = scales.get(row?.accn) ?? 1;
  if (scale === 1 || typeof row?.val !== 'number') return row;
  if (unit === 'shares') return { ...row, val: row.val * scale, _splitFactor: scale };
  if (unit.endsWith('/shares')) return { ...row, val: row.val / scale, _splitFactor: scale };
  return row;
}

/** True when the row describes the filing's own period, not a prior-period comparative. */
function isOwnPeriod(row: any, index: FilingIndex): boolean {
  return index.periodEnd.get(filingId(row)) === String(row?.end || '');
}

function interimLabel(start: string, end: string): string {
  const sameYear = start.slice(0, 4) && start.slice(0, 4) === end.slice(0, 4);
  if (sameYear && start.slice(5) === '01-01') {
    const monthDay = end.slice(5);
    if (monthDay === '03-31') return `${end.slice(0, 4)} Q1`;
    if (monthDay === '06-30') return `${end.slice(0, 4)} H1`;
    if (monthDay === '09-30') return `${end.slice(0, 4)} 9M`;
    if (monthDay === '12-31') return `${end.slice(0, 4)} FY YTD`;
  }
  // a quarter or a half-year that does not start in January (owner 2026-12-04: the date ranges ran over each other on
  // the axis): the quarter or the half it ends in
  if (start) {
    const days = (Date.parse(end) - Date.parse(start)) / 86_400_000;
    const month = Number(end.slice(5, 7));
    if (days >= 80 && days <= 100) return `${end.slice(0, 4)} Q${Math.ceil(month / 3)}`;
    if (days >= 170 && days <= 200 && (month === 6 || month === 12)) return `${end.slice(0, 4)} H${month === 6 ? 1 : 2}`;
    return `${start}–${end}`;
  }
  return end;
}

type Fiscal = { fy: number; fp: string };
/** `fiscal` is set only when the row's filing reports this period as its own (not a comparative). */
type PeriodInfo = { key: string; label: string; fiscal?: Fiscal };

/**
 * Periods are keyed by the fact's own dates, never by the filing's fy/fp: a 10-Q
 * also carries the prior-year quarter and year-to-date totals under the same fy/fp.
 * - Y: 52/53-week durations and the balance sheet at those year ends, keyed by end
 * - Q: 13-week durations and the filing's own balance sheet keyed by end, plus annual
 *   rows keyed `${end}|FY`; the fiscal fy/fp come only from the filing whose own period
 *   ends there (see periodLabels). For a company that files 10-Qs the fourth quarter is a
 *   quarter column keyed by the fiscal year end too: the 13 weeks an annual filing reports
 *   for that end (its quarterly data) and the year end balance sheet (deriveQ4 adds the rest)
 * - I: 6-K durations keyed `${end}|${start}` (3 months and year-to-date stay apart); a
 *   balance sheet joins every duration that ends on its date
 */
function periodInfos(row: any, mode: DataMode, index: FilingIndex): PeriodInfo[] {
  const end = String(row?.end || '');
  if (!end) return [];
  const days = durationDays(row);
  const id = filingId(row);

  if (mode === 'I') {
    if (!isInterimFiling(row)) return [];
    if (days != null) {
      const start = String(row.start);
      return [{ key: `${end}|${start}`, label: interimLabel(start, end) }];
    }
    const starts = [...(index.interimStarts.get(end) || [])].sort();
    if (!starts.length) return [{ key: `${end}|`, label: end }];
    return starts.map((start) => ({ key: `${end}|${start}`, label: interimLabel(start, end) }));
  }

  if (isAnnualFiling(row)) {
    const annual =
      days == null
        ? index.annualEnds.get(id)?.has(end) ??
          // An annual filing without 52/53-week durations: keep only its own balance sheet.
          index.periodEnd.get(id) === end
        : within(days, ANNUAL_DAYS);
    const fiscal = ownFiscal(row, index, /^FY$/);
    if (!annual) {
      const q4 = mode === 'Q' && index.quarterly && within(days, QUARTER_DAYS) && index.annualEnds.get(id)?.has(end);
      return q4 ? [{ key: end, label: end, fiscal }] : [];
    }
    if (mode === 'Y') return [{ key: end, label: endYear(end), fiscal }];
    const year = { key: `${end}|FY`, label: `${end} FY`, fiscal };
    return days == null && mode === 'Q' && index.quarterly ? [year, { key: end, label: end, fiscal }] : [year];
  }

  if (mode !== 'Q' || !isQuarterlyFiling(row)) return [];
  if (days == null ? !isOwnPeriod(row, index) : !within(days, QUARTER_DAYS)) return [];
  return [{ key: end, label: end, fiscal: ownFiscal(row, index, /^Q[1-4]$/) }];
}

function ownFiscal(row: any, index: FilingIndex, fpPattern: RegExp): Fiscal | undefined {
  const fy = Number(row?.fy);
  const fp = String(row?.fp || '');
  if (!isOwnPeriod(row, index) || !Number.isFinite(fy) || fy <= 0 || !fpPattern.test(fp)) return undefined;
  return { fy, fp };
}

/**
 * A 10-Q cash flow statement only has year-to-date totals (6 and 9 months). The quarter is
 * the difference of two year-to-date totals with the same start whose ends are one quarter
 * apart. Only additive amounts qualify: per-share values and share counts are not.
 */
function deriveQuarters(
  rows: any[],
  unit: string,
  index: FilingIndex,
): Array<{ row: any; info: PeriodInfo; total: number }> {
  if (unit.includes('/') || !currencyFromUnit(unit)) return [];
  const byStart = new Map<string, Map<string, any[]>>();
  const annualEnds = new Set<string>();
  for (const row of rows) {
    if (isAnnualFiling(row) && within(durationDays(row), ANNUAL_DAYS)) annualEnds.add(row.end);
    if (!isQuarterlyFiling(row) || typeof row.val !== 'number') continue;
    const days = durationDays(row);
    if (days == null || days < QUARTER_DAYS.min) continue;
    const ends = byStart.get(row.start) || new Map<string, any[]>();
    byStart.set(row.start, ends);
    ends.set(row.end, [...(ends.get(row.end) || []), row]);
  }

  const newest = (list: any[]) =>
    list.reduce((best, row) => (String(row.filed || '') > String(best.filed || '') ? row : best));
  const derived: Array<{ row: any; info: PeriodInfo; total: number }> = [];
  for (const ends of byStart.values()) {
    const sortedEnds = [...ends.keys()].sort();
    for (let i = 1; i < sortedEnds.length; i++) {
      const previous = newest(ends.get(sortedEnds[i - 1])!);
      const ytdRows = ends.get(sortedEnds[i])!;
      const ytd = newest(ytdRows);
      const gap = (Date.parse(ytd.end) - Date.parse(previous.end)) / DAY_MS;
      if (durationDays(ytd)! <= QUARTER_DAYS.max || !within(gap, QUARTER_DAYS)) continue;
      // A whole year in a 10-Q never replaces the year of the annual report, Q4 comes from that one (deriveQ4): FIX tags
      // its 2026 first quarter with the whole of 2025 (Revenues 1,831 instead of 9,102), Q4 2025 was -4,624. A concept no
      // 10-K tags for that year keeps the difference (CAT ProvisionForLoanLeaseAndOtherLosses 2012: 160 - 91 = 69)
      if (durationDays(ytd)! > NINE_MONTH_DAYS.max && annualEnds.has(ytd.end)) continue;
      const fiscal = ytdRows.map((row) => ownFiscal(row, index, /^Q[1-4]$/)).find(Boolean);
      derived.push({
        row: {
          ...ytd,
          start: addDays(previous.end, 1),
          val: ytd.val - previous.val,
          filed: String(ytd.filed || '') > String(previous.filed || '') ? ytd.filed : previous.filed,
          frame: undefined,
          _derivedFrom: { ytd: { start: ytd.start, end: ytd.end }, minus: { start: previous.start, end: previous.end } },
        },
        info: { key: ytd.end, label: ytd.end, fiscal },
        total: ytd.val,
      });
    }
  }
  return derived;
}

/** A total restated by less than this share is a rounding or a small reclassification, not another set of businesses. */
const RECAST_MIN = 0.01;
/** A year restated by more than this share in a later 10-K: the nine months of the next 10-Q may already follow that one. */
const SAME_YEAR_SPREAD = 0.005;
/** Shares the original 10-Q and the 10-K restate the year before by, one over the other: this close is one recast. */
const SAME_RECAST = { min: 0.8, max: 1.25 };
/** The first half to date: 21 to 29 weeks (KR 16 + 12). */
const HALF_YEAR_DAYS = { min: 150, max: 205 };
/** A nine months total this many times smaller than the original is a scale error (IESC FY2012 in thousands), not a recast. */
const SCALE_ERROR = 100;

const change = (from: any, to: any) => (from?.val && to ? (to.val - from.val) / Math.abs(from.val) : 0);

/**
 * The nine months to take off `year`: `nine` of the original 10-Q, or null when no filing gives them yet. They are the
 * nine months of the next year's 10-Q (its comparative), when the first 10-K of `year` leaves a business out that
 * the original 10-Q still holds: OXY sold OxyChem in Q4 2025, its 10-K reports 21,593 for 2025 without it, the 10-Q of
 * 2025 19,841 with it and the 10-Q of 2026 16,481 without it, so Q4 is 5,112 and not 1,752. The sign is the year
 * before: the same 10-K restates it (26,725 to 22,019) and the original 10-Q did not yet. HL and SPGI restate only in
 * 2026, their 10-K does not, so their Q4 stays the difference of the first filed totals.
 * Checked on the whole cache against the Q4 facts 10-Ks report themselves: where the two differences disagree and
 * exactly one agrees with the reported Q4, it is this one in 60 of 60 cases.
 *
 * Until that 10-Q is filed (February to November) the original nine months need a proof: the original 10-Q already
 * restated the year before by about the same share (SAME_RECAST: APP 2025 reported its apps as sold since the second
 * quarter), or the first half or the first quarter in the next year's 10-Qs repeats the original (originalRepeated).
 * Without it there is no Q4: OXY would show 1,752. Measured on the years whose third 10-Q came later, the later one hidden (846 flagged totals): the difference is
 * wrong by over 5% in 266 of them (28 of 50 of revenue tags) against 317 of 41,420 not flagged; when the first half
 * repeats the original it is right in 437 of 449, when it does not, wrong in 301 of 376; with the same share it is
 * right in 103 of 112.
 */
function nineMonthsOf(year: any, nine: any, rows: any[]): any | null {
  const byFiled = (list: any[]) => [...list].sort((a, b) => String(a.filed || '').localeCompare(String(b.filed || '')));
  const priorEnd = addDays(year.start, -1);
  /** How much the filing `id` restates a total of the year before: 0 when it repeats the first filed value. */
  const restated = (id: string, list: any[]) => {
    const own = list.find((row) => filingId(row) === id);
    const first = byFiled(list)[0];
    return own && String(first.filed || '') < String(own.filed || '') ? change(first, own) : 0;
  };
  const years = rows.filter((row) => isAnnualFiling(row));
  const nines = rows.filter((row) => !isAnnualFiling(row));
  const priorYears = years.filter((row) => row.end === priorEnd);
  const priorStart = byFiled(priorYears)[0]?.start;
  const priorNines = nines.filter((row) => row.start === priorStart && within(daysBetween(row.end, priorEnd), QUARTER_DAYS));
  const byYear = restated(filingId(year), priorYears);
  const byNine = restated(filingId(nine), priorNines);
  if (Math.abs(byYear) < RECAST_MIN || Math.abs(byYear - byNine) < RECAST_MIN) return nine;

  const newestYear = byFiled(years.filter((row) => row.start === year.start && row.end === year.end)).pop();
  if (Math.abs(change(year, newestYear)) > SAME_YEAR_SPREAD) return nine;
  const later = byFiled(nines.filter((row) => row.start === nine.start && row.end === nine.end)).find(
    (row) => String(row.filed || '') > String(year.filed || ''),
  );
  if (!later) return within(byNine / byYear, SAME_RECAST) || originalRepeated(year, rows) ? nine : null;
  return Math.abs(later.val) * SCALE_ERROR > Math.abs(nine.val) ? later : nine;
}

/** The next year's 10-Q repeats the first half of `year`, or before it is filed the first quarter, as first filed. */
function originalRepeated(year: any, rows: any[]): boolean {
  for (const length of [HALF_YEAR_DAYS, QUARTER_DAYS]) {
    const totals = rows
      .filter((row) => isQuarterlyFiling(row) && typeof row.val === 'number' && row.start === year.start && within(durationDays(row), length))
      .sort((a, b) => String(a.filed || '').localeCompare(String(b.filed || '')));
    const isNext = (row: any) => String(row.filed || '') > String(year.filed || '');
    const next = totals.find(isNext);
    if (next && !isNext(totals[0])) return Math.abs(next.val - totals[0].val) <= Math.abs(totals[0].val) * SAME_YEAR_SPREAD;
  }
  return false;
}

/**
 * Q4 of an additive amount from one company's rows of one concept and unit: the fiscal year minus the
 * nine months to date with the same start, both as first filed, so the two totals are of one vintage
 * (a later 10-K that recasts the year is never set against the nine months of the original 10-Q). The one
 * exception is a business sold in Q4, which the first 10-K already leaves out of the year (nineMonthsOf).
 * extractMetric ranks it after a Q4 the annual filing reports itself. Per-share values and share
 * counts are not additive and get no Q4 here (withQ4Eps in concepts.ts). Checked on the whole cache against
 * the Q4 facts 10-Ks report themselves: 4,963 of 5,191 agree within 0.5% (first-filed both; newest-filed
 * agree less often); the rest are recast years (AAPL FY2009) or a mistagged reported Q4 (AMZN 2012)
 */
export function deriveQ4(rows: any[], unit: string): any[] {
  return q4Rows(rows, unit).filter((row) => !row._withheld);
}

/** deriveQ4 plus the Q4 it does not show, marked `_withheld`: the nine months are not proven (nineMonthsOf). */
function q4Rows(rows: any[], unit: string): any[] {
  if (unit.includes('/') || !currencyFromUnit(unit)) return [];
  const firstFiled = new Map<string, any>();
  const keep = (row: any) => {
    const key = `${row.start}|${row.end}`;
    const seen = firstFiled.get(key);
    const filed = String(row.filed || '');
    const seenFiled = String(seen?.filed || '');
    if (!seen || filed < seenFiled || (filed === seenFiled && filingId(row) < filingId(seen))) firstFiled.set(key, row);
  };
  const totals = rows.filter((row) => {
    if (typeof row?.val !== 'number' || !row.start || !row.end) return false;
    const days = durationDays(row);
    return (isAnnualFiling(row) && within(days, ANNUAL_DAYS)) || (isQuarterlyFiling(row) && within(days, NINE_MONTH_DAYS));
  });
  totals.forEach(keep);
  const years: any[] = [];
  const nineMonths = new Map<string, any[]>();
  for (const row of firstFiled.values()) {
    if (isAnnualFiling(row)) years.push(row);
    else nineMonths.set(row.start, [...(nineMonths.get(row.start) || []), row]);
  }
  const derived: any[] = [];
  for (const year of years) {
    const original = (nineMonths.get(year.start) || [])
      .filter((row) => within(daysBetween(row.end, year.end), QUARTER_DAYS))
      .sort((a, b) => b.end.localeCompare(a.end))[0];
    if (!original) continue;
    const proven = nineMonthsOf(year, original, rows);
    const nine = proven || original;
    derived.push({
      ...year,
      start: addDays(nine.end, 1),
      val: year.val - nine.val,
      frame: undefined,
      _derivedFrom: {
        fy: { start: year.start, end: year.end, accn: year.accn },
        minus: { start: nine.start, end: nine.end, accn: nine.accn },
      },
      ...(proven ? {} : { _withheld: true }),
    });
  }
  return derived;
}

/** Period keys of the Q4 of `concept` that are not shown for want of proven nine months: a sum without this part is not the total. */
export function withheldQ4(facts: any, concept: string): Set<string> {
  const keys = new Set<string>();
  for (const [, taxonomy] of taxonomyEntries(facts)) {
    for (const [unit, rows] of Object.entries(taxonomy?.[concept]?.units || {})) {
      if (Array.isArray(rows)) for (const row of q4Rows(rows, unit)) if (row._withheld) keys.add(row.end);
    }
  }
  return keys;
}

function rowIsSupported(row: any, mode: DataMode): boolean {
  if (mode === 'Y') return isAnnualFiling(row);
  if (mode === 'I') return isInterimFiling(row);
  return isQuarterlyFiling(row) || isAnnualFiling(row);
}

export function currencyFromUnit(unit: string): string | null {
  if (unit === 'shares' || unit === 'pure') return null;
  const currency = unit.match(/^([A-Z]{3})(?:\/shares)?$/)?.[1];
  return currency || 'non-USD';
}

function selectUnit(candidates: UnitCandidate[], preference: CurrencyPreference): string | null {
  const units = [...new Set(candidates.map((candidate) => candidate.unit))];
  const currencyUnit = (currency: string) =>
    units.find((unit) => currencyFromUnit(unit) === currency);
  const monetaryUnits = units.filter((unit) => currencyFromUnit(unit));

  if (monetaryUnits.length) {
    const preferUsd = preference.preferUsd ?? true;
    if (preferUsd) {
      const usd = currencyUnit('USD');
      if (usd) return usd;
    }

    if (preference.preferredCurrency) {
      const preferred = currencyUnit(preference.preferredCurrency);
      if (preferred) return preferred;
    }

    if (!preferUsd) {
      const local = monetaryUnits.find((unit) => {
        const currency = currencyFromUnit(unit);
        return currency && currency !== 'USD' && currency !== 'non-USD';
      });
      if (local) return local;
    }

    return currencyUnit('USD') || monetaryUnits[0];
  }

  return units.find((unit) => unit === 'shares' || unit === 'pure') || units[0] || null;
}

type UnitCandidate = {
  taxonomy: string;
  concept: string;
  unit: string;
  rows: any[];
};

/** Detect the dominant non-USD reporting currency for the selected report mode. */
export function detectPrimaryCurrency(facts: any, mode: DataMode): string | null {
  const counts = new Map<string, number>();
  for (const [, taxonomy] of taxonomyEntries(facts)) {
    for (const fact of Object.values(taxonomy) as any[]) {
      for (const [unit, rows] of Object.entries(fact?.units || {})) {
        if (!Array.isArray(rows)) continue;
        const currency = currencyFromUnit(unit);
        if (!currency || currency === 'non-USD') continue;
        const count = rows.filter((row) => rowIsSupported(row, mode)).length;
        if (count) counts.set(currency, (counts.get(currency) || 0) + count);
      }
    }
  }

  return (
    [...counts.entries()].sort(
      (a, b) =>
        b[1] - a[1] ||
        Number(b[0] === 'USD') - Number(a[0] === 'USD') ||
        a[0].localeCompare(b[0]),
    )[0]?.[0] || null
  );
}

/**
 * Extract one dashboard metric from every returned SEC taxonomy.
 *
 * Currency selection is per metric and uses SEC-provided units only—values are
 * never converted with an FX rate. The caller may prefer USD or the detected
 * issuer currency. Annual 10-K/20-F/40-F, quarterly 10-Q, and foreign interim
 * 6-K reports are kept in distinct display modes.
 */
export function extractMetric(
  facts: any,
  keys: string[],
  mode: DataMode,
  preference: CurrencyPreference = {},
  options: ExtractOptions = {},
): ExtractedFact[] {
  const fallbackOnly = (options.fallbackOnly || []).filter((concept) => keys.includes(concept));
  if (fallbackOnly.length) {
    const main = keys.filter((concept) => !fallbackOnly.includes(concept));
    const rest = { ...options, fallbackOnly: undefined };
    const first = extractMetric(facts, main, mode, preference, rest);
    const fill = extractMetric(facts, fallbackOnly, mode, preference, rest);
    const have = new Set(first.map((row) => row._periodKey));
    const currency = first[0]?._currency;
    return [...first, ...fill.filter((row) => !have.has(row._periodKey) && (!first.length || row._currency === currency))];
  }
  const candidates: UnitCandidate[] = [];
  for (const [taxonomyName, taxonomy] of taxonomyEntries(facts)) {
    for (const concept of keys) {
      for (const [unit, rows] of Object.entries(taxonomy?.[concept]?.units || {})) {
        if (!Array.isArray(rows)) continue;
        const supportedRows = rows
          .filter((row) => rowIsSupported(row, mode) && !isExcluded(concept, row, options.exclude))
          .map((row) => (options.absolute && typeof row.val === 'number' && row.val < 0 ? { ...row, val: -row.val } : row));
        if (supportedRows.length) {
          candidates.push({ taxonomy: taxonomyName, concept, unit, rows: mode === 'Q' ? withoutOtherQuarters(supportedRows, unit) : supportedRows });
        }
      }
    }
  }
  if (!candidates.length) return [];
  if (options.partBelow) dropParts(candidates, keys, options.partBelow);

  const selectedUnit = selectUnit(candidates, preference);
  if (!selectedUnit) return [];

  const currency = currencyFromUnit(selectedUnit);
  const index = filingIndex(facts);
  let entries: Entry[] = [];
  for (const candidate of candidates.filter((item) => item.unit === selectedUnit)) {
    for (const row of candidate.rows) {
      for (const info of periodInfos(row, mode, index)) {
        entries.push({ row, info, candidate, derived: false });
      }
    }
    if (mode === 'Q') {
      for (const { row, info, total } of deriveQuarters(candidate.rows, candidate.unit, index)) {
        entries.push({ row, info, candidate, derived: true, total });
      }
      if (index.quarterly) {
        for (const row of q4Rows(candidate.rows, candidate.unit)) {
          const info = { key: row.end, label: row.end, fiscal: ownFiscal(row, index, /^FY$/) };
          entries.push({ row, info, candidate, derived: true, q4: true });
        }
      }
    }
  }

  if (options.partBelow && mode === 'Q') entries = withoutPartQuarters(entries, keys, options.partBelow);

  // The fiscal fy/fp of a period come from the filing that reports it as its own period,
  // even when a newer filing (a restated comparative) supplies the value.
  const fiscal = new Map<string, Fiscal>();
  for (const { info } of entries) {
    if (info.fiscal && !fiscal.has(info.key)) fiscal.set(info.key, info.fiscal);
  }

  // Reported values beat derived ones (unless `derivedByConcept`). Then the first concept of `keys` that reports the
  // period wins (aliases are ordered by meaning: NetIncomeLoss before ProfitLoss), and within
  // it the newest filing (restated values). A derived Q4 is ranked by its concept like a
  // reported one and only after a reported Q4 of the same concept, so the Q4 column reads the
  // concept of the other quarters (NetIncomeLoss, not a ProfitLoss of the 10-K quarterly data);
  // a `maxOf` concept takes any reported Q4 first.
  // Concepts in `maxOf` come first and compete differently: the newest filing wins, then its
  // nonzero `totalFirst` concept (Revenues), else the largest of its values. A filing may tag
  // a subset as an alias (ALLY: fee revenue under the contract tag, the total under Revenues)
  // or a gross amount (MA: revenue before rebates under the contract tag).
  const maxOf = new Set(options.maxOf || []);
  const totalFirst = new Set(options.totalFirst || []);
  const filingPeriod = (entry: { row: any; info: PeriodInfo }) => `${filingId(entry.row)}|${entry.info.key}`;
  const largest = new Map<string, number>();
  for (const entry of entries) {
    if (!maxOf.has(entry.candidate.concept)) continue;
    const key = filingPeriod(entry);
    largest.set(key, Math.max(largest.get(key) ?? -Infinity, Number(entry.row.val)));
  }
  const isTotal = (entry: { row: any; info: PeriodInfo; candidate: UnitCandidate }) => {
    const val = Number(entry.row.val);
    return (
      totalFirst.has(entry.candidate.concept) &&
      val > 0 &&
      val >= (largest.get(filingPeriod(entry)) ?? 0) * TOTAL_FIRST_MIN_SHARE
    );
  };
  const priority = (concept: string) => keys.indexOf(concept);
  const late = (entry: { derived: boolean; q4?: boolean; candidate: UnitCandidate }) =>
    entry.derived && !options.derivedByConcept && !(entry.q4 && !maxOf.has(entry.candidate.concept));
  entries.sort((a, b) => {
    if (late(a) !== late(b)) return Number(late(a)) - Number(late(b));
    const aMax = maxOf.has(a.candidate.concept);
    const bMax = maxOf.has(b.candidate.concept);
    if (aMax !== bMax) return Number(bMax) - Number(aMax);
    if (!aMax) {
      const rank = priority(a.candidate.concept) - priority(b.candidate.concept);
      if (rank) return rank;
      if (a.derived !== b.derived) return Number(a.derived) - Number(b.derived);
    }
    const filed = +new Date(b.row.filed || 0) - +new Date(a.row.filed || 0);
    if (filed) return filed;
    if (aMax) {
      const filing = filingId(a.row).localeCompare(filingId(b.row));
      if (filing) return filing;
      const total = Number(isTotal(b)) - Number(isTotal(a));
      if (total) return total;
      const value = Number(b.row.val) - Number(a.row.val);
      if (value) return value;
    }
    // SEC frames generally identify the discrete (not YTD) value.
    return Number(Boolean(b.row.frame)) - Number(Boolean(a.row.frame));
  });
  const q4Concepts = derivedQ4Concepts(entries);
  const byPeriod = new Map<string, ExtractedFact>();
  const scales = shareScales(facts);
  const withheld = new Set<string>();
  for (const { row, info, candidate, derived, q4 } of entries) {
    if (q4 && candidate.concept !== q4Concepts.get(info.key)) continue;
    // The Q4 of the line shown is not proven: another tag of the row is another line (IDR 2024: ProfitLoss 15.0, not 2.9)
    if (row._withheld && !byPeriod.has(info.key)) withheld.add(info.key);
    if (row._withheld || withheld.has(info.key)) continue;
    const chosen = byPeriod.get(info.key);
    if (chosen) {
      // Another `maxOf` alias of the same filing and period that is clearly larger than the
      // chosen value: the choice between a net and a gross total is worth a warning (MA, BLK).
      const val = Number(row.val);
      if (
        !derived &&
        !chosen._derived &&
        maxOf.has(candidate.concept) &&
        maxOf.has(chosen._concept) &&
        candidate.concept !== chosen._concept &&
        filingId(row) === filingId(chosen) &&
        val > Number(chosen.val) * (1 + OTHER_TAG_SPREAD) &&
        val > 0 &&
        !chosen._otherTags?.some((other: { concept: string }) => other.concept === candidate.concept)
      ) {
        chosen._otherTags = [...(chosen._otherTags || []), { concept: candidate.concept, val }];
      }
      continue;
    }
    byPeriod.set(info.key, {
      ...splitAdjusted(row, candidate.unit, scales),
      _periodKey: info.key,
      _periodLabel: info.label,
      _fiscal: fiscal.get(info.key) || null,
      _derived: derived,
      _taxonomy: candidate.taxonomy,
      _concept: candidate.concept,
      _secUnit: candidate.unit,
      _currency: currency,
    });
  }
  return Array.from(byPeriod.values());
}

/** Nine months of another line than the quarters shown next to it: under half or over twice their sum (KEY D&A 68 against 1,336). */
const OTHER_LINE_RATIO = 2;

/**
 * The one concept a derived Q4 may read, per Q4 key: the concept the year column shows, else the concept the last of the
 * nine months shows, so Q4 is of the same line as the year or as the quarters next to it, else the first concept in the
 * order of the row whose nine months are of the size of the three quarters shown. `entries` are sorted best first.
 * GOLD FY2025: Revenues 10,979 - 8,467 = 2,512, not 177 - 36 = 141 of a contract tag that came a year later. PM 2021 and
 * 2022: net revenue, not the one with excise taxes. F 2022: the year and the quarters read NetIncomeLoss, only ProfitLoss
 * has both totals and gives the Q4. KEY 2024: the year and the quarters read two D&A tags with no Q4 of their own, a
 * third one gave 5 next to quarters of 430: no Q4 is better than one of another line.
 */
function derivedQ4Concepts(entries: Array<{ row: any; info: PeriodInfo; candidate: UnitCandidate; q4?: boolean }>): Map<string, string> {
  const shown = new Map<string, { concept: string; row: any }>();
  const derivable = new Map<string, Array<{ concept: string; nine: any }>>();
  for (const { row, info, candidate, q4 } of entries) {
    if (q4) {
      const { start, end, accn } = row._derivedFrom.minus;
      const nine = candidate.rows.find((item) => item.start === start && item.end === end && item.accn === accn);
      derivable.set(info.key, [...(derivable.get(info.key) || []), { concept: candidate.concept, nine }]);
    } else if (!shown.has(info.key)) shown.set(info.key, { concept: candidate.concept, row });
  }
  const sameSize = (nine: any) => {
    const quarters = [...shown.values()].filter(
      ({ row }) => row.start >= nine.start && row.end <= nine.end && within(durationDays(row), QUARTER_DAYS),
    );
    if (quarters.length !== 3) return true;
    const sum = Math.abs(quarters.reduce((total, { row }) => total + row.val, 0));
    const val = Math.abs(nine.val);
    return val * OTHER_LINE_RATIO >= sum && val <= sum * OTHER_LINE_RATIO;
  };
  const chosen = new Map<string, string>();
  derivable.forEach((list, key) => {
    const own =
      list.find(({ concept }) => concept === shown.get(`${key}|FY`)?.concept) ||
      list.find(({ concept, nine }) => concept === shown.get(nine.end)?.concept) ||
      list.find(({ nine }) => sameSize(nine));
    if (own) chosen.set(key, own.concept);
  });
  return chosen;
}

/** The filing forms the static cache keeps (KEEP_FORMS of scripts/fundamentals-data.py); an /A amendment counts as its form. */
export const KEPT_FORMS = ['10-K', '10-Q', '20-F', '40-F', '6-K'];
const isKeptForm = (row: any) => KEPT_FORMS.includes(baseForm(row?.form));

/** A proven alias repeats the row's value in at least this many distinct period ends (ALIAS_MIN_PERIODS of the fetcher). */
export const ALIAS_MIN_PERIODS = 3;

const aliasCache = new WeakMap<object, Map<string, string[]>>();

/**
 * Concepts the company's own filings prove to be the line of `base`: a filer that moves a line to another tag repeats
 * the old numbers under the new one (NEE: RegulatedAndUnregulatedOperatingRevenue = Revenues in 2009-2012, then alone).
 * A candidate (any concept not in `exclude`) is proven when a fact of it has exactly the same nonzero value as a fact of
 * a base concept for the same unit, start and end in at least ALIAS_MIN_PERIODS distinct period ends, and no filing tags
 * both for one period with different values (then it is another line: O's rental revenue next to total revenue). Values
 * of different filings may differ (restated comparatives). Exact equality: a sub-line can sit within 0.5% of the total.
 * Most agreeing period ends first, then by name. `exclude` is the same set for every call (KEPT_CONCEPTS).
 */
export function provenAliases(facts: any, base: string[], exclude: ReadonlySet<string>): string[] {
  const normalized = normalizeFacts(facts);
  if (!normalized || typeof normalized !== 'object' || !base.length) return [];
  const cacheKey = base.join('|');
  const cached = aliasCache.get(normalized) || new Map<string, string[]>();
  aliasCache.set(normalized, cached);
  const hit = cached.get(cacheKey);
  if (hit) return hit;

  const slotOf = (unit: string, row: any) => `${unit}|${row.start || ''}|${row.end}`;
  const usable = (row: any) => typeof row?.val === 'number' && !!row.end && isKeptForm(row);
  const slots = new Map<string, Array<{ val: number; filing: string }>>();
  for (const [, taxonomy] of taxonomyEntries(facts)) {
    for (const concept of base) {
      for (const [unit, rows] of Object.entries(taxonomy?.[concept]?.units || {})) {
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          if (!usable(row)) continue;
          const slot = slotOf(unit, row);
          slots.set(slot, [...(slots.get(slot) || []), { val: row.val, filing: filingId(row) }]);
        }
      }
    }
  }
  const stats = new Map<string, { disproved: boolean; ends: Set<string> }>();
  if (slots.size) {
    for (const [, taxonomy] of taxonomyEntries(facts)) {
      for (const [concept, fact] of Object.entries(taxonomy) as Array<[string, any]>) {
        if (exclude.has(concept)) continue;
        for (const [unit, rows] of Object.entries(fact?.units || {})) {
          if (!Array.isArray(rows)) continue;
          for (const row of rows) {
            if (!usable(row)) continue;
            const known = slots.get(slotOf(unit, row));
            if (!known) continue;
            const stat = stats.get(concept) || { disproved: false, ends: new Set<string>() };
            stats.set(concept, stat);
            const sameFiling = known.filter((other) => other.filing === filingId(row));
            if (sameFiling.length && !sameFiling.some((other) => other.val === row.val)) stat.disproved = true;
            if (row.val !== 0 && known.some((other) => other.val === row.val)) stat.ends.add(String(row.end));
          }
        }
      }
    }
  }
  const proven = [...stats]
    .filter(([, stat]) => !stat.disproved && stat.ends.size >= ALIAS_MIN_PERIODS)
    .sort((a, b) => b[1].ends.size - a[1].ends.size || a[0].localeCompare(b[0]))
    .map(([concept]) => concept);
  cached.set(cacheKey, proven);
  return proven;
}

/**
 * The rows of `first` plus the rows of `fill` for the periods `first` leaves empty or holds a `weak` concept in (a
 * concept that is used only when nothing else is tagged). A fill row in another currency than `first` is left out.
 */
export function fillGaps(first: ExtractedFact[], fill: ExtractedFact[], weak: string[] = []): ExtractedFact[] {
  const currency = first[0]?._currency;
  const have = new Set(first.filter((row) => !weak.includes(row._concept)).map((row) => row._periodKey));
  const added = fill.filter((row) => !have.has(row._periodKey) && (!first.length || row._currency === currency));
  const taken = new Set(added.map((row) => row._periodKey));
  return [...first.filter((row) => !taken.has(row._periodKey)), ...added];
}

/** A 52/53-week year end drifts a few days around the same date: within this many days it is the same year end. */
const SLOT_DAYS = 20;

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

function addYears(date: string, years: number): string {
  const moved = new Date(Date.parse(date));
  moved.setUTCFullYear(moved.getUTCFullYear() + years);
  return moved.toISOString().slice(0, 10);
}

/**
 * Annual period ends that are fiscal year ends: one with another annual end 52/53 weeks away, or
 * with no other annual end within a year. A 10-K duration of 52/53 weeks that is not a fiscal
 * year (RF: a buyback program from 2013-03-18 to 2014-03-31) has neither and is left out.
 */
function fiscalYearEnds(annualEnds: string[]): string[] {
  return annualEnds.filter((end) => {
    const near = annualEnds.filter((other) => other !== end && Math.abs(daysBetween(end, other)) <= ANNUAL_DAYS.max);
    return !near.length || near.some((other) => Math.abs(daysBetween(end, other)) >= ANNUAL_DAYS.min);
  });
}

/**
 * The fiscal year end a period belongs to, resolved per period so a change of the year end
 * (RGLD: June until 2021, December since) labels each year by its own end:
 * - the first year end on or after the period end within one fiscal year (380 days)
 * - else the first later year end minus whole years (a transition period, NOW July to December 2011)
 * - else the latest year end plus whole years (the year is not filed yet)
 * `yearEnds` is sorted oldest first and not empty.
 */
function fiscalYearEnd(end: string, yearEnds: string[]): string {
  const later = yearEnds.find((yearEnd) => yearEnd >= end);
  if (later) {
    let years = 0;
    while (daysBetween(end, addYears(later, -(years + 1))) >= -SLOT_DAYS) years++;
    return addYears(later, -years);
  }
  const last = yearEnds[yearEnds.length - 1];
  let years = 1;
  while (daysBetween(end, addYears(last, years)) < -SLOT_DAYS) years++;
  return addYears(last, years);
}

/** Most frequent value; on a tie the earlier one in `values` wins. */
function majority<T>(values: T[]): T | undefined {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  let best: T | undefined;
  for (const value of values) if (best === undefined || counts.get(value)! > counts.get(best)!) best = value;
  return best;
}

type LabelKey = { key: string; end: string; annual: boolean; fallback: string; fy: number | undefined };

/**
 * Column label for every period key of the extracted rows.
 * - I: the dates of the 6-K period
 * - Y and Q: the company's fiscal year. Filings tag fy/fp inconsistently (CRWD tagged its
 *   fiscal 2026 Q1 as fy 2025, KR tagged first quarters as Q2 for years), so labels are not
 *   copied from fy/fp. Each period belongs to the fiscal year that ends on or after it
 *   (fiscalYearEnd: per period, so a change of the year end keeps both calendars right); its
 *   quarter counts the quarters (91 days) left to that year end. The fiscal year number is the
 *   calendar year of that year end plus the offset most filings use between their own fy and
 *   that calendar year (HD calls the year that ends in February 2026 fiscal 2025)
 * A label that would still repeat falls back to the period end date.
 */
export function periodLabels(rows: ExtractedFact[], mode: DataMode): Map<string, string> {
  const keys = new Map<string, LabelKey & { votes: number[] }>();
  for (const row of rows) {
    const key = row._periodKey;
    const item = keys.get(key) || {
      key,
      end: key.split('|')[0],
      annual: mode === 'Y' || key.endsWith('|FY'),
      fallback: mode === 'I' ? row._periodLabel : key.replace('|', ' '),
      fy: undefined,
      votes: [],
    };
    keys.set(key, item);
    if (row._fiscal) item.votes.push(row._fiscal.fy);
  }
  const items = [...keys.values()];
  for (const item of items) item.fy = majority(item.votes);

  const labels = new Map(items.map((item) => [item.key, item.fallback]));
  const fiscalEnds = fiscalYearEnds([...new Set(items.filter((item) => item.annual).map((item) => item.end))].sort());
  if (mode !== 'I' && fiscalEnds.length) {
    // An annual column that is not a fiscal year keeps its dates.
    const labelled = items.filter((item) => !item.annual || fiscalEnds.includes(item.end));
    const yearEnds = new Map(labelled.map((item) => [item.key, fiscalYearEnd(item.end, fiscalEnds)]));
    // The fiscal year end on or after a period end, as a calendar year (JNJ 2023-01-01 -> 2022).
    const yearEndOf = (item: LabelKey) => Number(endYear(yearEnds.get(item.key)!));
    const offset =
      majority(
        labelled
          .filter((item) => item.fy !== undefined)
          .sort((a, b) => b.end.localeCompare(a.end))
          .map((item) => item.fy! - yearEndOf(item)),
      ) ?? 0;
    for (const item of labelled) {
      const year = yearEndOf(item) + offset;
      if (mode === 'Y') labels.set(item.key, String(year));
      else if (item.annual) labels.set(item.key, `${year} FY`);
      else {
        const quarter = 4 - Math.round(daysBetween(item.end, yearEnds.get(item.key)!) / 91.3);
        labels.set(item.key, `${year} Q${Math.min(Math.max(quarter, 1), 4)}`);
      }
    }
  }

  const byLabel = new Map<string, string[]>();
  for (const [key, label] of labels) byLabel.set(label, [...(byLabel.get(label) || []), key]);
  for (const duplicates of byLabel.values()) {
    if (duplicates.length > 1) for (const key of duplicates) labels.set(key, keys.get(key)!.fallback);
  }
  return labels;
}

/**
 * Gross profit is often not tagged (or only for Q4 in a 10-K): fall back to revenue minus
 * cost of revenue for the same period and currency.
 */
export function withGrossProfitFallback(
  grossProfit: ExtractedFact[],
  revenue: ExtractedFact[],
  costOfRevenue: ExtractedFact[],
): ExtractedFact[] {
  const have = new Set(grossProfit.map((row) => row._periodKey));
  const currency = grossProfit[0]?._currency;
  const cost = new Map(costOfRevenue.map((row) => [row._periodKey, row]));
  const fallback = revenue.flatMap((rev): ExtractedFact[] => {
    const cor = cost.get(rev._periodKey);
    if (have.has(rev._periodKey) || !cor || rev._currency !== cor._currency) return [];
    if (grossProfit.length && rev._currency !== currency) return [];
    if (typeof rev.val !== 'number' || typeof cor.val !== 'number') return [];
    return [
      { ...rev, val: rev.val - cor.val, _concept: `${rev._concept} - ${cor._concept}`, _derived: true },
    ];
  });
  return [...grossProfit, ...fallback];
}

const byPeriodKey = (rows: ExtractedFact[]) => new Map(rows.map((row) => [row._periodKey, row]));

/** A row's number when it is in the given currency. */
function amountIn(row: ExtractedFact | undefined, currency: string | null): number | undefined {
  return row && typeof row.val === 'number' && row._currency === currency ? row.val : undefined;
}

/**
 * The sign most filings give a fact for its own dates. A later filing that repeats the amount with
 * the opposite sign is outvoted: FCX tags FY2014 minority interest 523 in two 10-Ks and -523 in the
 * third, the newest, which made ProfitLoss minus it -222 instead of -1,268. A tie keeps the newest
 * filing's sign; derived quarters are left as they are.
 */
export function withSignConsensus(rows: ExtractedFact[], facts: any): ExtractedFact[] {
  return rows.map((row) => {
    if (row._derived || typeof row.val !== 'number' || row.val === 0) return row;
    const all = normalizeFacts(facts)?.[row._taxonomy]?.[row._concept]?.units?.[row._secUnit];
    if (!Array.isArray(all)) return row;
    const same = all.filter(
      (other: any) => other?.start === row.start && other?.end === row.end && typeof other.val === 'number' && Math.abs(other.val) === Math.abs(row.val),
    );
    const negative = same.filter((other: any) => other.val < 0).length;
    const positive = same.length - negative;
    const flip = row.val < 0 ? positive > negative : negative > positive;
    return flip ? { ...row, val: -row.val } : row;
  });
}

/** The net income concept that is attributable to the parent as tagged. */
const PARENT_NET_INCOME = 'NetIncomeLoss';
/** Net income with the noncontrolling interests. */
const PROFIT_LOSS = 'ProfitLoss';
/** Net income after preferred dividends: the parent's net income is never below it. */
const AVAILABLE_TO_COMMON = 'NetIncomeLossAvailableToCommonStockholdersBasic';

/**
 * Net income attributable to the parent where NetIncomeLoss is not tagged: ProfitLoss (which
 * includes noncontrolling interests) minus NetIncomeLossAttributableToNoncontrollingInterest of
 * the same period and currency, marked derived. It replaces "available to common" (after
 * preferred dividends: OXY FY2024 2,364) and a bare ProfitLoss. Without the minority interest tag
 * the row stays as extracted (a bare ProfitLoss is dropped when the minority interest of its Q4 is `withheld`,
 * withheldQ4): ProfitLoss alone overstates filers with large minority interests
 * (IBKR FY2025 4,357 vs 984, FCX FY2025 4,152 vs 2,204), so "available to common" keeps its place.
 * Some filers flip the sign of the minority interest from one 10-K to the next (FCX FY2017 278 in
 * one, -278 in two others). Next to "available to common" the sign is therefore chosen by the
 * identity parent >= common: of ProfitLoss minus and plus the minority interest, the smallest
 * value that is not below "available to common" (FCX FY2017 1,817, not 2,373; OXY FY2024 3,056 for
 * 2,364 to common). When neither is, the row stays as extracted.
 */
export function withParentNetIncome(
  netIncome: ExtractedFact[],
  profitLoss: ExtractedFact[],
  noncontrolling: ExtractedFact[],
  withheld: ReadonlySet<string> = new Set(),
): ExtractedFact[] {
  const total = byPeriodKey(profitLoss);
  const minority = byPeriodKey(noncontrolling);
  const shown = netIncome.filter((row) => row._concept !== PROFIT_LOSS || !row._derived || !withheld.has(row._periodKey));
  return shown.map((row) => {
    if (row._concept === PARENT_NET_INCOME) return row;
    const whole = total.get(row._periodKey);
    const all = amountIn(whole, row._currency);
    const minorityShare = amountIn(minority.get(row._periodKey), row._currency);
    if (!whole || all === undefined || minorityShare === undefined) return row;
    let val = all - minorityShare;
    if (row._concept === AVAILABLE_TO_COMMON && typeof row.val === 'number') {
      const common = row.val;
      const above = [all - minorityShare, all + minorityShare].filter((value) => value >= common).sort((a, b) => a - b);
      if (!above.length) return row;
      val = above[0];
    }
    return {
      ...whole,
      val,
      _periodLabel: row._periodLabel,
      _fiscal: row._fiscal,
      _concept: 'ProfitLoss - NetIncomeLossAttributableToNoncontrollingInterest',
      _derived: true,
    };
  });
}

/**
 * Bank revenue = net interest income + noninterest income, marked derived, for a period whose
 * revenue is missing (WFC, GS, MS, RF tag no total) or is not a reported total and is smaller
 * (TBBK, HBAN, RF tag only fee revenue under the contract tag). A reported total (`totals`,
 * Revenues or RevenuesNetOfInterestExpense) is never replaced. Both parts must be tagged for the
 * period: NoninterestIncome is a bank line, so industrial filers that tag InterestIncomeExpenseNet
 * alone are left as they are.
 */
export function withBankRevenue(
  revenue: ExtractedFact[],
  netInterest: ExtractedFact[],
  noninterest: ExtractedFact[],
  totals: string[],
): ExtractedFact[] {
  const currency = revenue[0]?._currency;
  const other = byPeriodKey(noninterest);
  const out = byPeriodKey(revenue);
  for (const interest of netInterest) {
    if (typeof interest.val !== 'number') continue;
    if (revenue.length && interest._currency !== currency) continue;
    const fees = amountIn(other.get(interest._periodKey), interest._currency);
    if (fees === undefined) continue;
    const sum = interest.val + fees;
    if (!(sum > 0)) continue;
    const chosen = out.get(interest._periodKey);
    if (chosen && (totals.includes(chosen._concept) || !(typeof chosen.val === 'number' && chosen.val < sum))) continue;
    out.set(interest._periodKey, {
      ...interest,
      val: sum,
      _concept: 'InterestIncomeExpenseNet + NoninterestIncome',
      _derived: true,
    });
  }
  return [...out.values()];
}

const DEPRECIATION = 'Depreciation';
const DEPRECIATION_PLUS_AMORTIZATION = 'Depreciation + AmortizationOfIntangibleAssets';

const MILLION = 1e6;

/** True when a D&A row is the depreciation `plain` of its period, a derived one in whole millions within one million. */
function repeats(row: ExtractedFact, plain: number | undefined): boolean {
  if (plain === undefined) return false;
  const rounded = row._derived && row.val % MILLION === 0 && plain % MILLION === 0;
  return Math.abs(row.val - plain) <= (rounded ? MILLION : 0);
}

/**
 * D&A from its parts where the row holds only depreciation: Depreciation plus AmortizationOfIntangibleAssets of the
 * same period and currency, marked derived (AMD tags the amortization of acquired intangibles apart). A D&A tag that
 * repeats the Depreciation of the period (`plain`) is depreciation too: MSCI 2025 tags 23.4 under both, the
 * amortization 169.5 apart. The difference of two totals in whole millions may miss it by one: SPGI 2015 Q2 is 43 - 22 = 21
 * next to Depreciation 22. Without the amortization tag the row stays as is,
 * but a Q4 whose amortization is `withheld` (withheldQ4) is dropped: GE Q4 2015 1,210 of depreciation is not the D&A.
 */
export function withAmortization(
  depreciation: ExtractedFact[],
  amortization: ExtractedFact[],
  plain: ExtractedFact[] = [],
  withheld: ReadonlySet<string> = new Set(),
): ExtractedFact[] {
  const extra = byPeriodKey(amortization);
  const alone = byPeriodKey(plain);
  return depreciation.flatMap((row) => {
    if (typeof row.val !== 'number') return row;
    if (row._concept !== DEPRECIATION && !repeats(row, amountIn(alone.get(row._periodKey), row._currency))) return row;
    const amount = amountIn(extra.get(row._periodKey), row._currency);
    if (amount === undefined) return withheld.has(row._periodKey) ? [] : row;
    return { ...row, val: row.val + amount, _concept: DEPRECIATION_PLUS_AMORTIZATION, _derived: true };
  });
}

/** Depreciation below this share of the year's D&A: a quarter with depreciation alone is not the D&A of the quarter. */
const DEPRECIATION_MIN_SHARE = 2 / 3;

/**
 * Q mode: D&A without the quarters that hold only depreciation while over a third of the year they belong to (or of
 * the newest year before them) is amortization the 10-Qs do not tag: GILD 2026 quarters of 93, 98 and 132 next to
 * 2,770 of 2025, of which 370 is depreciation. No quarter is better than one of another line. `plain` as above.
 */
export function withoutDepreciationOnly(rows: ExtractedFact[], plain: ExtractedFact[]): ExtractedFact[] {
  const years = rows
    .filter((row) => row._periodKey.endsWith('|FY'))
    .sort((a, b) => b.end.localeCompare(a.end));
  const alone = byPeriodKey(plain);
  return rows.filter((row) => {
    if (row._periodKey.endsWith('|FY') || row._concept !== DEPRECIATION) return true;
    const year = years.find((item) => String(item.start) <= String(row.start));
    const part = year && amountIn(alone.get(year._periodKey), year._currency);
    return !year || part === undefined || part >= year.val * DEPRECIATION_MIN_SHARE;
  });
}

/** Why a period's revenue-based ratios are not meaningful, or null when they are. */
export type RevenueCheck = 'belowNetIncome' | 'belowGrossProfit' | null;

/**
 * Revenue below a positive gross profit is a part of the total. Revenue below a positive net
 * income is a part of the total too (TBBK, HBAN, RF tag only fee revenue under the contract tag)
 * or the year holds a one-time gain (CME FY2017 tax reform). Either way the caller hides the
 * revenue-based ratios of that period instead of showing a margin above 100%; no number is made up.
 */
export function revenueCheck(revenue: unknown, netIncome: unknown, grossProfit: unknown): RevenueCheck {
  if (typeof revenue !== 'number') return null;
  if (typeof netIncome === 'number' && netIncome > 0 && revenue < netIncome) return 'belowNetIncome';
  if (typeof grossProfit === 'number' && grossProfit > 0 && revenue < grossProfit) return 'belowGrossProfit';
  return null;
}

/**
 * Two tagged amounts that are the same number. Exact, because real short-term borrowings can sit
 * close to the current maturities: AAPL 2021 Q3 commercial paper 8,000 next to 8,039 term debt,
 * WMT 2017 Q2 3,262 next to 3,254.
 */
function sameAmount(a: number | undefined, b: number | undefined): boolean {
  return a !== undefined && b !== undefined && a !== 0 && a === b;
}

/**
 * Total debt of one period from the individual debt concepts (value or undefined per concept).
 * LongTermDebt includes the current maturities and DebtCurrent includes the short-term
 * borrowings, so the parts are combined without counting either twice:
 * - LongTermDebtNoncurrent + DebtCurrent
 * - LongTermDebtNoncurrent + LongTermDebtCurrent + short-term borrowings
 * - LongTermDebt + short-term borrowings
 * - otherwise whatever single long-term part exists + short-term borrowings
 * Short-term borrowings: ShortTermBorrowings, else CommercialPaper, else IFRS ShorttermBorrowings.
 * They are left out when they equal LongTermDebtCurrent to the dollar: the filer tagged one line
 * twice (AMD FY2025 874 and 874, ICE FY2025 1,035 and 1,035).
 * Aliases that only fill a gap (the Stocks tag map): LongTermDebtAndCapitalLeaseObligations is the
 * noncurrent part when neither LongTermDebtNoncurrent nor LongTermDebt is tagged, and
 * LongTermDebtAndCapitalLeaseObligationsCurrent the current maturities when LongTermDebtCurrent is not.
 * Then DebtLongtermAndShorttermCombinedAmount is the whole debt, and last the note lines REITs tag
 * (O: NotesPayable or SeniorNotes or UnsecuredDebt, plus SecuredDebt, LineOfCredit) + short-term borrowings,
 * only when one of the notes is tagged.
 * Without any long-term part the total is unknown, not the current part alone: CVX FY2024 tags
 * only DebtCurrent and JPM only ShortTermBorrowings, which gave Debt/Equity 0.08x and 0.18x.
 */
export function totalDebt(part: (concept: string) => number | undefined): number | null {
  const currentMaturities = part('LongTermDebtCurrent') ?? part('LongTermDebtAndCapitalLeaseObligationsCurrent');
  let borrowings = part('ShortTermBorrowings') ?? part('CommercialPaper') ?? part('ShorttermBorrowings') ?? 0;
  if (sameAmount(borrowings, currentMaturities)) borrowings = 0;
  const total = part('LongTermDebt');
  const noncurrent =
    part('LongTermDebtNoncurrent') ?? (total === undefined ? part('LongTermDebtAndCapitalLeaseObligations') : undefined);
  const current = part('DebtCurrent');
  const borrowingsIfrs = part('LongtermBorrowings');
  const combined = part('DebtLongtermAndShorttermCombinedAmount');
  let debt: number;
  if (noncurrent !== undefined && current !== undefined) debt = noncurrent + current;
  else if (noncurrent !== undefined && currentMaturities !== undefined) debt = noncurrent + currentMaturities + borrowings;
  else if (total !== undefined) debt = total + borrowings;
  else if (noncurrent !== undefined) debt = noncurrent + borrowings;
  else if (borrowingsIfrs !== undefined) debt = borrowingsIfrs + borrowings;
  else if (combined !== undefined) debt = combined;
  else {
    // The notes are the long-term part: SecuredDebt or LineOfCredit alone is a fraction of the debt
    // (MET FY2025 tags 352 secured debt next to 355 short-term borrowings, its senior notes elsewhere)
    const notes = part('NotesPayable') ?? part('SeniorNotes') ?? part('UnsecuredDebt');
    if (notes === undefined) return null;
    const lineOfCredit = part('LineOfCredit');
    if (sameAmount(borrowings, lineOfCredit)) borrowings = 0;
    debt = notes + (part('SecuredDebt') ?? 0) + (lineOfCredit ?? 0) + borrowings;
  }
  return debt || null;
}

/** Why a ratio has no number although its inputs are tagged. */
export type NotMeaningful = 'negativeEquity';

export type Ratio = { value: number | null; nm?: NotMeaningful };

/**
 * A ratio over equity (ROE, Debt/Equity). Equity at or below zero makes it meaningless, not
 * negative: MCD FY2025 ROE 8,563 / -1,791 = -478% for a profitable company, LOW FY2025
 * Debt/Equity -4.02x. The value stays null and `nm` says why.
 */
export function equityRatio(numerator: number | null | undefined, equity: number | null | undefined): Ratio {
  if (typeof numerator !== 'number' || typeof equity !== 'number') return { value: null };
  if (equity <= 0) return { value: null, nm: 'negativeEquity' };
  return { value: numerator / equity };
}

/** A tagged share count of one period: the value and its concept. */
export type ShareCount = { val: number; concept: string };

/** Why a share count is not used for per-share values. */
export type ShareCountIssue = 'scale' | 'basis';

export type PerShareCount = { count: number | null; concept?: string; issue?: ShareCountIssue };

/** Net income divided by one EPS of the same period: the share count that EPS was computed on. */
export type ShareCheck = { implied: number; eps: number; filed?: string };

/** The share count implied by net income and EPS of one period (null when they cannot tell). */
export function impliedShares(netIncome: unknown, eps: unknown): ShareCheck | null {
  if (typeof netIncome !== 'number' || typeof eps !== 'number' || !netIncome || !eps) return null;
  if (Math.sign(netIncome) !== Math.sign(eps)) return null; // EPS of continuing operations, preferred dividends
  return { implied: netIncome / eps, eps };
}

const inBand = (ratio: number, [low, high]: [number, number]) => ratio >= low && ratio <= high;
/** A count within this band of the implied shares is consistent (weighted vs period end, preferred dividends). */
export const SHARES_CONSISTENT: [number, number] = [0.5, 2];
/** Another tagged count this close to the implied shares replaces a count outside the band. */
const SHARES_AGREE: [number, number] = [0.9, 1.1];
/** Beyond this band a count may be on another share basis (one class of two, before a reverse split). */
const SHARES_OTHER_BASIS: [number, number] = [0.1, 10];
/** EPS below this (in currency units) is rounded too coarsely to judge a share count by. */
const SHARES_MIN_EPS = 0.1;
/** Thousands or millions typed as units, or the other way round. */
const SCALE_ERRORS = [1e-6, 1e-3, 1e3, 1e6];

/** True when a count is consistent with any of the period's EPS checks within the band. */
export function sharesAgree(count: number, checks: ShareCheck[], band: [number, number] = SHARES_CONSISTENT): boolean {
  return count > 0 && checks.some((check) => inBand(count / check.implied, band));
}

/**
 * The share count to divide by for per-share values of one period, checked against net income
 * divided by diluted and basic EPS (`checks`; consistent with either is enough, ICE 2015 Q2
 * tags diluted EPS 22,400,000):
 * - consistent within 0.5 to 2, or nothing to check against: the shown count (unchanged)
 * - else another tagged count of the period within 10% of the implied shares: that count, when
 *   the shown one is broken (zero, negative, a power of 1000 off) or EPS is at least 0.10 (HEI
 *   FY2020: CommonStockSharesOutstanding 54.2M is one class of two, diluted weighted 137.3M;
 *   CRWD 2020 Q2 EPS -0.035 next to a wrong 866.8M count is not evidence)
 * - else a power of 1000 off: not used (MCD FY2025 716.4 shares typed for 716.4 million; EVER,
 *   COP thousands; PAGS 1000 times too many), unless a neighbouring period's consistent count
 *   matches it, then EPS is the error (WIX FY2020 EPS -3,070)
 * - else 10 times off or more with EPS of at least 0.10, while another tagged count of the period
 *   is consistent: two share bases in one period, not used (SIRI FY2022: 3,891M before the 2024
 *   exchange, EPS restated after it next to a weighted 368M)
 * - anything else (preferred dividends, participating securities before an IPO, net income
 *   tagged in another scale than EPS): unchanged
 */
export function perShareCount(
  shown: ShareCount | undefined,
  others: ShareCount[],
  checks: ShareCheck[],
  neighbours: number[] = [],
): PerShareCount {
  if (!shown) return { count: null };
  const unchanged = { count: shown.val > 0 ? shown.val : null, concept: shown.concept };
  if (!checks.length || sharesAgree(shown.val, checks)) return unchanged;
  const ratios = checks.map((check) => shown.val / check.implied);
  const scaleError = ratios.some((ratio) => SCALE_ERRORS.some((factor) => inBand(ratio / factor, [0.9, 1.1])));
  const reliable = checks.some((check) => Math.abs(check.eps) >= SHARES_MIN_EPS);
  const agreeing = others.find((other) => sharesAgree(other.val, checks, SHARES_AGREE));
  if (agreeing && (shown.val <= 0 || scaleError || reliable)) return { count: agreeing.val, concept: agreeing.concept };
  if (shown.val <= 0) return { count: null };
  if (scaleError) {
    const confirmed = neighbours.some((count) => inBand(shown.val / count, SHARES_CONSISTENT));
    return confirmed ? unchanged : { count: null, issue: 'scale' };
  }
  const otherBasis = ratios.every((ratio) => !inBand(ratio, SHARES_OTHER_BASIS));
  if (reliable && otherBasis && others.some((other) => sharesAgree(other.val, checks))) return { count: null, issue: 'basis' };
  return unchanged;
}

/** Beyond this factor from the implied shares a count is no count of the company at all (0, one class of 8,000 shares). */
const SHARES_ABSURD = 500;
const POWERS = [1e3, 1e6, 1e-3, 1e-6];

/**
 * Share counts filed in another scale, in units (`_scaleFactor`): MCD tags 716.4 for 716.4 million, ASM and PAGS a
 * thousand times too many. `checksOf`: net income / EPS of a period; `othersOf`: the other counts tagged for it.
 * - a neighbour that agrees with its own checks and is of the same size: unchanged, the EPS is the error (WIX FY2020)
 * - the power of 1000 that brings the count within 10% of the implied shares
 * - else, when the count is not positive or 500 times off, another tagged count within 10% of them (SPG tags the 8,000
 *   shares of its class B, SIRI 0), then the power that brings it within 0.5 to 2 (RTX 2008 counts issued shares)
 * - nothing to check against: the power that brings it within 0.5 to 2 of the nearest counts of another size on both
 *   sides (OR 2017: 127,939 between 104.7 and 156.6 million; HSY 2010 Q2 and Q3 in thousands)
 * A count restated after a reverse split is left alone: filed after the EPS it does not agree with, of the size of the
 * next period, which agrees with its own EPS or has no later period a power of 1000 away (OPXS 2014: 0.3 million restated
 * in 2015, EPS on 168 million).
 */
export function withShareScale(
  rows: ExtractedFact[],
  checksOf: (periodKey: string) => ShareCheck[],
  othersOf: (periodKey: string) => ExtractedFact[],
): ExtractedFact[] {
  const scaled = (row: ExtractedFact, factor: number | undefined) =>
    factor ? { ...row, val: row.val * factor, _scaleFactor: factor } : undefined;
  const sameSize = (a: number, b: number) => inBand(a / b, SHARES_CONSISTENT);
  const input = [...rows].sort((a, b) => a._periodKey.localeCompare(b._periodKey));
  const checks = input.map((row) => checksOf(row._periodKey));
  const agrees = input.map((row, i) => typeof row.val === 'number' && sharesAgree(row.val, checks[i]));
  const checked = [...input];
  /** The nearest count of another size than `row` in `list`, over a run of equally broken ones. */
  const otherSize = (row: ExtractedFact, list: ExtractedFact[]) => list.find((item) => !sameSize(row.val, item.val))?.val;
  const inUnits = (row: ExtractedFact, i: number): ExtractedFact => {
    if (typeof row.val !== 'number' || agrees[i] || !checks[i].length) return row;
    if ([i - 1, i + 1].some((n) => agrees[n] && sameSize(row.val, input[n].val))) return row;
    const restated = checks[i].every(({ filed }) => filed && row.filed && filed < row.filed);
    const later = otherSize(row, checked.slice(i + 1));
    const powerOff = later > 0 && POWERS.some((factor) => sameSize(row.val * factor, later));
    const next = checked[i + 1];
    if (restated && next && sameSize(row.val, next.val) && (!powerOff || sharesAgree(next.val, checks[i + 1]))) return row;
    const power = (band: [number, number]) => POWERS.find((factor) => sharesAgree(row.val * factor, checks[i], band));
    const near = scaled(row, power(SHARES_AGREE));
    if (near) return near;
    const absurd = checks[i].every(({ implied }) => !inBand(row.val / implied, [1 / SHARES_ABSURD, SHARES_ABSURD]));
    if (!absurd) return row;
    const other = othersOf(row._periodKey).find((item) => typeof item.val === 'number' && sharesAgree(item.val, checks[i], SHARES_AGREE));
    return other || scaled(row, power(SHARES_CONSISTENT)) || row;
  };
  for (let i = input.length - 1; i >= 0; i--) checked[i] = inUnits(input[i], i);
  // newest first: a count before a reverse split must not be measured against a later one still in the old basis
  for (let i = checked.length - 1; i >= 0; i--) {
    const row = checked[i];
    if (checks[i].length || !(row.val > 0)) continue;
    const near = [otherSize(row, checked.slice(0, i).reverse()), otherSize(row, checked.slice(i + 1))];
    if (!near.every((val) => val > 0)) continue;
    checked[i] = scaled(row, POWERS.find((factor) => near.every((val) => sameSize(row.val * factor, val)))) || row;
  }
  return checked;
}

function sorted(values: Set<string>): string[] {
  return Array.from(values).sort();
}

/** Describe both what SEC returned and what the current dashboard mode used. */
export function inspectReporting(facts: any, usedRows: ExtractedFact[]): ReportingInfo {
  const availableTaxonomies = new Set<string>();
  const availableForms = new Set<string>();
  const availableCurrencies = new Set<string>();

  for (const [taxonomyName, taxonomy] of taxonomyEntries(facts)) {
    availableTaxonomies.add(taxonomyName);
    for (const fact of Object.values(taxonomy) as any[]) {
      for (const [unit, rows] of Object.entries(fact?.units || {})) {
        const currency = currencyFromUnit(unit);
        // Unknown/custom units (employee, segment, rate, etc.) are not currencies.
        if (currency && currency !== 'non-USD') availableCurrencies.add(currency);
        if (!Array.isArray(rows)) continue;
        for (const row of rows) {
          const form = baseForm(row?.form);
          if (form) availableForms.add(form);
        }
      }
    }
  }

  return {
    availableTaxonomies: sorted(availableTaxonomies),
    availableForms: sorted(availableForms),
    availableCurrencies: sorted(availableCurrencies),
    usedTaxonomies: sorted(new Set(usedRows.map((row) => row._taxonomy).filter(Boolean))),
    usedForms: sorted(new Set(usedRows.map((row) => baseForm(row.form)).filter(Boolean))),
    usedCurrencies: sorted(new Set(usedRows.map((row) => row._currency).filter(Boolean) as string[])),
  };
}
