/// <reference types="bun" />
/// <reference types="node" />
// scripts/fundamentals-data.py: the alias candidates the cache keeps besides KEEP_CONCEPTS. Run against a synthetic
// companyfacts fixture; SEC is never contacted
import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/fundamentals-data.py', import.meta.url));

/** runs `body` (python) with the fetcher loaded as `fd` and the fixture as `facts`; prints JSON back */
function py(facts: unknown, body: string[]): any {
  const code = [
    'import importlib.util, json, sys, types',
    'sys.modules.setdefault("requests", types.ModuleType("requests"))',
    'spec = importlib.util.spec_from_file_location("fd", sys.argv[1])',
    'fd = importlib.util.module_from_spec(spec); spec.loader.exec_module(fd)',
    'facts = json.loads(sys.argv[2])',
    ...body,
  ].join('\n');
  const out = execFileSync('python3', ['-c', code, script, JSON.stringify(facts)], { encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').pop()!);
}

const f = (accn: string, filed: string, form: string, start: string, end: string, val: number) => ({ accn, filed, form, start, end, val });
const Y = (y: number) => [`${y}-01-01`, `${y}-12-31`] as const;
const Q1 = (y: number) => [`${y}-01-01`, `${y}-03-31`] as const;

/** the Step 3 fixture: Revenues, a candidate that agrees in three period ends, a part that agrees in two, noise */
function base(): any {
  return {
    'us-gaap': {
      Revenues: {
        units: {
          USD: [
            f('k10', '2011-02-01', '10-K', ...Y(2008), 100),
            f('k10', '2011-02-01', '10-K', ...Y(2009), 110),
            f('k10', '2011-02-01', '10-K', ...Y(2010), 120),
            f('q10', '2010-05-01', '10-Q', ...Q1(2010), 28),
          ],
        },
      },
      TotalRevenueTest: {
        units: {
          USD: [
            f('k11', '2012-02-01', '10-K', ...Y(2009), 110),
            f('k11', '2012-02-01', '10-K', ...Y(2010), 120),
            f('k11', '2012-02-01', '10-K', ...Y(2011), 130),
            f('q11', '2011-05-01', '10-Q', ...Q1(2010), 28),
            f('q11', '2011-05-01', '10-Q', ...Q1(2011), 31),
          ],
        },
      },
      PartRevenueTest: {
        units: { USD: [f('k11', '2012-02-01', '10-K', ...Y(2009), 110), f('k11', '2012-02-01', '10-K', ...Y(2010), 120)] },
      },
      UnrelatedTest: { units: { USD: [f('k11', '2012-02-01', '10-K', ...Y(2011), 7)] } },
    },
  };
}

const candidates = (facts: any) => py(facts, ['print(json.dumps(sorted(fd.alias_candidates(facts))))']);

test('alias_candidates: three period ends with the same value', () => {
  expect(candidates(base())).toEqual(['TotalRevenueTest']);
});

test('a zero, another form and another unit prove nothing', () => {
  const zero = base();
  for (const concept of ['Revenues', 'TotalRevenueTest']) {
    for (const row of zero['us-gaap'][concept].units.USD) if ([110, 120, 28].includes(row.val)) row.val = 0;
  }
  expect(candidates(zero)).toEqual([]);

  const form = base();
  form['us-gaap'].TotalRevenueTest.units.USD.filter((row: any) => row.accn === 'q11').forEach((row: any) => (row.form = '8-K'));
  expect(candidates(form)).toEqual([]);

  const unit = base();
  unit['us-gaap'].TotalRevenueTest.units = { EUR: unit['us-gaap'].TotalRevenueTest.units.USD };
  expect(candidates(unit)).toEqual([]);
});

test('trim_facts keeps the candidate, drops the rest', () => {
  expect(py(base(), ['print(json.dumps(sorted(fd.trim_facts(facts)["us-gaap"])))'])).toEqual(['Revenues', 'TotalRevenueTest']);
});

test('a concept of KEEP_CONCEPTS is never a candidate', () => {
  const facts = base();
  facts['us-gaap'].NetIncomeLoss = facts['us-gaap'].TotalRevenueTest;
  delete facts['us-gaap'].TotalRevenueTest;
  expect(candidates(facts)).toEqual([]);
});
