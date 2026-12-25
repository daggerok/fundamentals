/// <reference types="bun" />
/// <reference types="node" />
// scripts/fundamentals-data.py: a report companyfacts has no statements of (cover facts only, or not there at all) is
// read from its own XBRL instance. Run against fake answers; SEC is never contacted
import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withTestDir } from './test-dir';

const script = fileURLToPath(new URL('../scripts/fundamentals-data.py', import.meta.url));

/** runs `body` (python) with the fetcher loaded as `fd`, DATA_DIR in a fresh test folder; prints JSON back */
function py(body: string[]): any {
  const code = [
    'import importlib.util, json, sys, types',
    'from datetime import date, datetime, timezone',
    'from pathlib import Path',
    'sys.modules.setdefault("requests", types.ModuleType("requests"))',
    'spec = importlib.util.spec_from_file_location("fd", sys.argv[1])',
    'fd = importlib.util.module_from_spec(spec); spec.loader.exec_module(fd)',
    'fd.DATA_DIR = Path(sys.argv[2]); fd.INDEX_PATH = fd.DATA_DIR / "index.json"',
    'fd.REQUEST_SLEEP = 0; fd.SKIP_FRESH_HOURS = 0; fd.MIN_FACTS_BYTES = 0; fd.MIN_SIZE_RATIO = 0',
    'fd._now = lambda: datetime(2026, 12, 25, tzinfo=timezone.utc)',
    ...body,
  ].join('\n');
  const out = withTestDir('fetcher-reports', (dir) => execFileSync('python3', ['-c', code, script, dir], { encoding: 'utf8' }));
  return JSON.parse(out.trim().split('\n').pop()!);
}

// a company as TSM is in companyfacts: the 20-F of 2025 whole, the 20-F of 2026 with its cover only
const COMPANY = [
  'OLD, NEW = "0001-25-000001", "0001-26-000002"',
  'def fact(accn, end, val, filed, form="20-F"): return {"start": end[:4] + "-01-01", "end": end, "val": val, "accn": accn, "fy": int(end[:4]), "fp": "FY", "form": form, "filed": filed}',
  'def facts(statement=False):',
  '    revenue = [fact(OLD, "2024-12-31", 2894, "2025-04-17")] + ([fact(NEW, "2025-12-31", 3809, "2026-04-16")] if statement else [])',
  '    return {"ifrs-full": {"Revenue": {"label": "Revenue", "units": {"TWD": revenue}}},',
  '            "dei": {"EntityCommonStockSharesOutstanding": {"units": {"shares": [fact(NEW, "2025-12-31", 25, "2026-04-16")]}}}}',
  'subs = {"sic": "3674", "filings": {"recent": {"accessionNumber": [NEW, OLD], "form": ["20-F", "20-F"], "filingDate": ["2026-04-16", "2025-04-17"], "reportDate": ["2025-12-31", "2024-12-31"], "isXBRL": [1, 1], "isInlineXBRL": [1, 1]}}}',
  'XML = b"""<xbrl xmlns="http://www.xbrl.org/2003/instance" xmlns:x="http://xbrl.org/2006/xbrldi" xmlns:ifrs-full="https://xbrl.ifrs.org/taxonomy/2025-03-27/ifrs-full" xmlns:dei="http://xbrl.sec.gov/dei/2025" xmlns:own="http://www.tsmc.com/20251231">',
  '<context id="y"><entity><identifier scheme="s">0000000007</identifier></entity><period><startDate>2025-01-01</startDate><endDate>2025-12-31</endDate></period></context>',
  '<context id="i"><entity><identifier scheme="s">0000000007</identifier></entity><period><instant>2025-12-31</instant></period></context>',
  '<context id="seg"><entity><identifier scheme="s">0000000007</identifier><segment><x:explicitMember dimension="a">b</x:explicitMember></segment></entity><period><startDate>2025-01-01</startDate><endDate>2025-12-31</endDate></period></context>',
  '<context id="sub"><entity><identifier scheme="s">0000000008</identifier></entity><period><startDate>2025-01-01</startDate><endDate>2025-12-31</endDate></period></context>',
  '<unit id="twd"><measure>iso4217:TWD</measure></unit><unit id="eps"><divide><unitNumerator><measure>iso4217:TWD</measure></unitNumerator><unitDenominator><measure>xbrli:shares</measure></unitDenominator></divide></unit>',
  '<dei:DocumentFiscalYearFocus contextRef="y">2025</dei:DocumentFiscalYearFocus><dei:DocumentFiscalPeriodFocus contextRef="y">FY</dei:DocumentFiscalPeriodFocus>',
  '<ifrs-full:Revenue contextRef="y" unitRef="twd" decimals="-3">3800</ifrs-full:Revenue><ifrs-full:Revenue contextRef="y" unitRef="twd" decimals="-1">3809</ifrs-full:Revenue>',
  '<ifrs-full:Revenue contextRef="seg" unitRef="twd" decimals="0">11</ifrs-full:Revenue><ifrs-full:Revenue contextRef="sub" unitRef="twd" decimals="0">12</ifrs-full:Revenue>',
  '<ifrs-full:Assets contextRef="i" unitRef="twd" decimals="0">7000</ifrs-full:Assets><ifrs-full:Equity contextRef="i" unitRef="twd" decimals="0"/>',
  '<ifrs-full:DilutedEarningsLossPerShare contextRef="y" unitRef="eps" decimals="2">66.25</ifrs-full:DilutedEarningsLossPerShare><own:Revenue contextRef="y" unitRef="twd" decimals="0">13</own:Revenue></xbrl>"""',
  'asked = []',
  'listing = {"directory": {"item": [{"name": "tsm_lab.xml"}, {"name": "FilingSummary.xml"}, {"name": "tsm-20251231_htm.xml"}]}}',
  'fd._get_json = lambda s, url: (asked.append(url), listing)[1]',
  'fd._get_bytes = lambda s, url: (asked.append(url), XML)[1]',
  'path = fd.DATA_DIR / "TSM.json"; meta = {"cik": "0000000007", "title": "TSM"}',
  'def reads(left=5): return {"left": left, "read": 0, "failed": 0, "waiting": 0}',
  'def run(base, count, record=subs):',
  '    merged, reports = fd.add_missing_reports(None, "0000000007", base, record, path, count)',
  '    fd.write_ticker_cache("TSM", meta, {"facts": merged}, record, reports)',
  '    return json.loads(path.read_text())',
  'def revenue(doc): return [(r["end"], r["val"], r["accn"]) for r in doc["facts"]["ifrs-full"]["Revenue"]["units"]["TWD"]]',
];

test('a report with cover facts only is read from its instance: totals of the company itself, the most precise value', () => {
  expect(py([
    ...COMPANY,
    'count = reads(); doc = run(facts(), count)',
    'print(json.dumps({"asked": asked, "count": count, "reports": doc["reports"], "revenue": doc["facts"]["ifrs-full"]["Revenue"],',
    '  "assets": doc["facts"]["ifrs-full"]["Assets"], "eps": doc["facts"]["ifrs-full"]["DilutedEarningsLossPerShare"]["units"]["TWD/shares"][0]["val"], "equity": "Equity" in doc["facts"]["ifrs-full"]}))',
  ])).toEqual({
    asked: [
      'https://www.sec.gov/Archives/edgar/data/7/000126000002/index.json',
      'https://www.sec.gov/Archives/edgar/data/7/000126000002/tsm-20251231_htm.xml',
    ],
    count: { left: 4, read: 1, failed: 0, waiting: 0 },
    reports: { '0001-26-000002': { form: '20-F', filed: '2026-04-16', read: '2026-12-25' } },
    revenue: {
      label: 'Revenue',
      units: {
        TWD: [
          { start: '2024-01-01', end: '2024-12-31', val: 2894, accn: '0001-25-000001', fy: 2024, fp: 'FY', form: '20-F', filed: '2025-04-17' },
          { start: '2025-01-01', end: '2025-12-31', val: 3809, accn: '0001-26-000002', fy: 2025, fp: 'FY', form: '20-F', filed: '2026-04-16' },
        ],
      },
    },
    assets: { units: { TWD: [{ end: '2025-12-31', val: 7000, accn: '0001-26-000002', fy: 2025, fp: 'FY', form: '20-F', filed: '2026-04-16' }] } },
    eps: 66.25,
    equity: false,
  });
});

test('a report is read once, stays without the filing list, and gives way to companyfacts when it has the report', () => {
  expect(py([
    ...COMPANY,
    'first = run(facts(), reads()); requests = len(asked)',
    'again = run(facts(), reads()); offline = run(facts(), reads(), {})',
    'own = run(facts(True), reads())',
    'print(json.dumps([len(asked) == requests, again == first, revenue(offline) == revenue(first), "reports" in own, len(revenue(own))]))',
  ])).toEqual([true, true, true, false, 2]);
});

test('a failed read and a used up limit leave the file as it is; an instance with no rows is not asked every day', () => {
  expect(py([
    ...COMPANY,
    'good = fd._get_bytes',
    'def broken(s, url): raise RuntimeError("timeout")',
    'fd._get_bytes = broken; failed = reads(); a = run(facts(), failed)',
    'waiting = reads(0); b = run(facts(), waiting)',
    'listing["directory"]["item"] = []; empty = reads(); c = run(facts(), empty); before = len(asked); run(facts(), reads()); same_day = len(asked) - before',
    'fd._now = lambda: datetime(2027, 1, 25, tzinfo=timezone.utc); fd._get_bytes = good',
    'listing["directory"]["item"] = [{"name": "a_htm.xml"}]; d = run(facts(), reads())',
    'print(json.dumps([failed, "reports" in a, waiting, "reports" in b, empty["read"], len(revenue(c)), same_day, len(revenue(d))]))',
  ])).toEqual([
    { left: 4, read: 0, failed: 1, waiting: 0 }, false,
    { left: 0, read: 0, failed: 0, waiting: 1 }, false,
    1, 1, 0, 2,
  ]);
});

test('missing_reports: kept forms with XBRL, not older than the limit; a 6-K only when it names an earlier period', () => {
  expect(py([
    'rows = [("a", "6-K", "2026-08-07", "2026-06-30", 1), ("b", "6-K", "2026-09-10", "2026-09-10", 1), ("c", "10-Q", "2026-11-05", "2026-09-30", 1),',
    '  ("d", "20-F", "2026-04-16", "2025-12-31", 0), ("e", "10-K", "2023-02-01", "2022-12-31", 1), ("f", "8-K", "2026-12-01", "2026-12-01", 1), ("g", "40-F", "2026-03-23", "2025-12-31", 1)]',
    'names = ("accessionNumber", "form", "filingDate", "reportDate", "isXBRL")',
    'subs = {"filings": {"recent": {n: [r[i] for r in rows] for i, n in enumerate(names)}}}',
    'print(json.dumps([[r["accn"] for r in fd.missing_reports(s, {"g"}, date(2026, 12, 25))] for s in (subs, {}, None)]))',
  ])).toEqual([['c', 'a'], [], []]);
});

test('an amendment with any fact counts as carried', () => {
  expect(py([
    'row = lambda accn, form: {"end": "2025-12-31", "val": 1, "accn": accn, "form": form}',
    'print(json.dumps(sorted(fd.carried_reports({"dei": {"X": {"units": {"shares": [row("cover", "20-F"), row("amended", "20-F/A")]}}}, "us-gaap": {"Assets": {"units": {"USD": [row("whole", "10-K")]}}}}))))',
  ])).toEqual(['amended', 'whole']);
});
