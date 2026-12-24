// One revenue line for every period of a company: the facts of a filer that used its revenue tags for different lines in
// different filings, put under the tag of the line they are. extractRows (concepts.ts) reads revenue from the result.
import { ALIAS_MIN_PERIODS, filingId, normalizeFacts } from './data-utils';

const TOTAL = 'Revenues';
const CONTRACT = 'RevenueFromContractWithCustomerExcludingAssessedTax';
const WITH_EXCISE = 'RevenueFromContractWithCustomerIncludingAssessedTax';
/** The tags of the first line before 2018: with or without excise taxes, each filer in its own way. */
const OLD_SALES = ['SalesRevenueNet', 'SalesRevenueGoodsNet'];
const GROSS_PROFIT = 'GrossProfit';
const COSTS = ['CostOfGoodsSold', 'CostOfGoodsAndServicesSold', 'CostOfRevenue'];

/** Two amounts within this share are the same line: STZ restated its sales by 0.1% with the new revenue standard. */
const SAME_LINE = 0.005;
/** Sales with excise taxes are above net sales by at least this share: PM 180%, STZ 10%. */
const EXCISE_MIN = 0.05;

type Units = Record<string, any[]>;
/** Rows by unit of one us-gaap concept. */
type Taxonomy = Record<string, { units?: Units }>;

const same = (a: number, b: number) => Math.abs(a - b) <= Math.abs(b) * SAME_LINE;
const slotOf = (unit: string, row: any) => `${unit}|${row.start || ''}|${row.end}`;
const filingSlotOf = (unit: string, row: any) => `${filingId(row)}|${slotOf(unit, row)}`;

function eachRow(taxonomy: Taxonomy, concept: string, visit: (row: any, unit: string) => void): void {
  for (const [unit, rows] of Object.entries(taxonomy[concept]?.units || {})) {
    if (Array.isArray(rows)) for (const row of rows) if (typeof row?.val === 'number') visit(row, unit);
  }
}

function withRows(taxonomy: Taxonomy, concept: string, change: (rows: any[], unit: string) => any[]): Taxonomy {
  const fact = taxonomy[concept];
  const units: Units = {};
  for (const [unit, rows] of Object.entries(fact?.units || {})) units[unit] = Array.isArray(rows) ? change(rows, unit) : rows;
  return { ...taxonomy, [concept]: { ...fact, units } };
}

/**
 * Filings that hold the total revenue under the contract tag and the contract revenue under Revenues, while other
 * filings of the company tag the same two amounts the other way round: OXY 2018 is Revenues 15,560 and contract 17,824 in
 * the 10-K of 2019, the reverse in the 10-K of 2020 (TRGP 2017-2019 the same). The total is the larger one. A filing that
 * repeats a pair of such a filing is one too: TRGP's 10-Q of 2018-11 repeats in the next year's.
 */
function swappedFilings(taxonomy: Taxonomy): Set<string> {
  const totals = new Map<string, number>();
  eachRow(taxonomy, TOTAL, (row, unit) => totals.set(filingSlotOf(unit, row), row.val));
  const pairs: Array<{ filing: string; pair: string; reverse: string; totalIsLess: boolean }> = [];
  eachRow(taxonomy, CONTRACT, (row, unit) => {
    const total = totals.get(filingSlotOf(unit, row));
    if (total === undefined || total === row.val) return;
    const slot = slotOf(unit, row);
    pairs.push({ filing: filingId(row), pair: `${slot}|${total}|${row.val}`, reverse: `${slot}|${row.val}|${total}`, totalIsLess: total < row.val });
  });
  const known = new Set(pairs.map(({ pair }) => pair));
  const less = pairs.filter(({ totalIsLess }) => totalIsLess);
  const swapped = new Set(less.filter(({ reverse }) => known.has(reverse)).map(({ filing }) => filing));
  for (let size = -1; size !== swapped.size; ) {
    size = swapped.size;
    const repeated = new Set(less.filter(({ filing }) => swapped.has(filing)).map(({ pair }) => pair));
    for (const { filing, pair } of less) if (repeated.has(pair)) swapped.add(filing);
  }
  return swapped;
}

/** The larger amount of each pair of a swapped filing under Revenues, the smaller one under the contract tag. */
function withoutSwappedTags(taxonomy: Taxonomy): Taxonomy {
  const swapped = swappedFilings(taxonomy);
  if (!swapped.size) return taxonomy;
  const amounts = (concept: string) => {
    const map = new Map<string, number>();
    eachRow(taxonomy, concept, (row, unit) => {
      if (swapped.has(filingId(row))) map.set(filingSlotOf(unit, row), row.val);
    });
    return map;
  };
  const totals = amounts(TOTAL);
  const contracts = amounts(CONTRACT);
  const exchange = (other: Map<string, number>, otherTag: string) => (rows: any[], unit: string) =>
    rows.map((row) => {
      const slot = filingSlotOf(unit, row);
      const total = totals.get(slot);
      const contract = contracts.get(slot);
      return total !== undefined && contract !== undefined && total < contract ? { ...row, val: other.get(slot), _taggedAs: otherTag } : row;
    });
  return withRows(withRows(taxonomy, TOTAL, exchange(contracts, CONTRACT)), CONTRACT, exchange(totals, TOTAL));
}

/**
 * Sales with excise taxes under an old sales tag, replaced by net revenue: PM tags SalesRevenueNet 73,908 for 2015 and
 * the net 26,685 only since 2016, STZ SalesRevenueGoodsNet 7,223.8 for fiscal 2016. The old tag is that line when it
 * repeats the one including assessed tax, clearly above the one excluding it, in ALIAS_MIN_PERIODS period ends. No tag
 * holds the net amount of the old years, but gross profit plus cost of revenue is it: 17,429 + 9,365 = 26,794 for PM
 * 2015. Proven on as many period ends where the net revenue is tagged too (PM 2016: 17,294 + 9,391 = 26,685).
 * A period without both parts stays empty. MO reports with excise taxes in every year, so it is left alone.
 */
function withoutExcise(taxonomy: Taxonomy): Taxonomy {
  const netBySlot = new Map<string, number[]>();
  eachRow(taxonomy, CONTRACT, (row, unit) => netBySlot.set(slotOf(unit, row), [...(netBySlot.get(slotOf(unit, row)) || []), row.val]));
  const excise = new Map<string, number>();
  eachRow(taxonomy, WITH_EXCISE, (row, unit) => {
    if (netBySlot.get(slotOf(unit, row))?.every((net) => row.val > net * (1 + EXCISE_MIN))) excise.set(slotOf(unit, row), row.val);
  });
  if (!excise.size) return taxonomy;

  const profits = new Map<string, number>();
  eachRow(taxonomy, GROSS_PROFIT, (row, unit) => profits.set(filingSlotOf(unit, row), row.val));
  const sums = new Map<string, { val: number; rule: string }>();
  const provenEnds = new Set<string>();
  for (const concept of COSTS) {
    eachRow(taxonomy, concept, (row, unit) => {
      const slot = filingSlotOf(unit, row);
      const profit = profits.get(slot);
      if (profit === undefined || sums.has(slot)) return;
      const val = profit + row.val;
      sums.set(slot, { val, rule: `${GROSS_PROFIT} + ${concept}` });
      if (netBySlot.get(slotOf(unit, row))?.some((net) => same(val, net))) provenEnds.add(row.end);
    });
  }
  if (provenEnds.size < ALIAS_MIN_PERIODS) return taxonomy;

  let out = taxonomy;
  for (const concept of OLD_SALES) {
    const ends = new Set<string>();
    eachRow(taxonomy, concept, (row, unit) => {
      const amount = excise.get(slotOf(unit, row));
      if (amount !== undefined && same(row.val, amount)) ends.add(row.end);
    });
    if (ends.size < ALIAS_MIN_PERIODS) continue;
    out = withRows(out, concept, (rows, unit) =>
      rows.flatMap((row) => {
        const sum = sums.get(filingSlotOf(unit, row));
        return sum ? [{ ...row, val: sum.val, _taggedAs: sum.rule }] : [];
      }),
    );
  }
  return out;
}

const cache = new WeakMap<object, any>();

/**
 * The facts with one revenue line per tag, the same object when nothing is mixed. A moved row holds in `_taggedAs` the tag
 * the filing gives its amount, or the rule it is built with. Kept per facts object: the yearly and the quarterly view and
 * the caches of data-utils.ts then share one result.
 */
export function withOneRevenueLine(facts: any): any {
  const normalized = normalizeFacts(facts);
  const taxonomy = normalized?.['us-gaap'];
  if (!taxonomy || typeof taxonomy !== 'object') return facts;
  if (!cache.has(normalized)) {
    const fixed = withoutExcise(withoutSwappedTags(taxonomy));
    cache.set(normalized, fixed === taxonomy ? normalized : { ...normalized, 'us-gaap': fixed });
  }
  return cache.get(normalized);
}
