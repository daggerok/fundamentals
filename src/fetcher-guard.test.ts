/// <reference types="bun" />
/// <reference types="node" />
// scripts/fundamentals-data.py: the scheduled run covers every published company, not only data/All.txt, and a cut
// down SEC answer is not written over a good file. Run against fake answers; SEC is never contacted
import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withTestDir } from './test-dir';

const script = fileURLToPath(new URL('../scripts/fundamentals-data.py', import.meta.url));

/** runs `body` (python) with the fetcher loaded as `fd`, DATA_DIR in a fresh test folder; prints JSON back */
function py(body: string[], env: Record<string, string> = {}): any {
  const code = [
    'import importlib.util, json, sys, types',
    'from pathlib import Path',
    'sys.modules.setdefault("requests", types.ModuleType("requests"))',
    'spec = importlib.util.spec_from_file_location("fd", sys.argv[1])',
    'fd = importlib.util.module_from_spec(spec); spec.loader.exec_module(fd)',
    'fd.DATA_DIR = Path(sys.argv[2])',
    'fd.INDEX_PATH = fd.DATA_DIR / "index.json"',
    'fd.REQUEST_SLEEP = 0',
    'fd.SKIP_FRESH_HOURS = 0',
    'meta = {"cik": "0000000001", "title": "T"}',
    'def facts(n):',
    '    rows = [{"end": "2025-12-31", "val": i, "form": "10-K", "filed": "2026-02-01"} for i in range(n)]',
    '    return {"facts": {"us-gaap": {"Revenues": {"units": {"USD": rows}}}}}',
    'def run(symbols, answers):',
    '    fd._session = lambda: None',
    '    fd.load_company_tickers = lambda s: {}',
    '    fd.ticker_index = lambda t: {s: {"cik": str(i).zfill(10), "title": s} for i, s in enumerate(symbols)}',
    '    cik = {str(i).zfill(10): s for i, s in enumerate(symbols)}',
    '    def get(session, url):',
    '        if "submissions" in url: return {}',
    '        answer = answers[cik[url.split("CIK")[1].split(".")[0]]]',
    '        if answer is None: raise FileNotFoundError(url)',
    '        return facts(answer)',
    '    fd._get_json = get',
    '    return fd.main()',
    ...body,
  ].join('\n');
  const out = withTestDir('fetcher-guard', (dir) =>
    execFileSync('python3', ['-c', code, script, dir], { encoding: 'utf8', env: { ...process.env, ...env } }));
  return JSON.parse(out.trim().split('\n').pop()!);
}

test('the queue is the list plus every published company it does not name, one spelling of a class share', () => {
  expect(py([
    'for s in ("AAPL", "BRK-B", "GILD", "index", "company_tickers"):',
    '    (fd.DATA_DIR / f"{s}.json").write_text("{}")',
    'print(json.dumps(fd.with_published(["MSFT", "AAPL", "BRK.B"])))',
  ])).toEqual(['MSFT', 'AAPL', 'BRK.B', 'GILD']);
});

test('a run over the list fetches the published companies too when INCLUDE_PUBLISHED=1, and the workflow sets it', () => {
  const body = [
    'fd.write_ticker_cache("GILD", meta, facts(200))',
    'run(["AAPL", "GILD"], {"AAPL": 200, "GILD": 300})',
    'doc = json.loads((fd.DATA_DIR / "GILD.json").read_text())',
    'print(json.dumps(len(doc["facts"]["us-gaap"]["Revenues"]["units"]["USD"])))',
  ];
  expect(py(body, { TICKERS: 'AAPL', INCLUDE_PUBLISHED: '1' })).toBe(300);
  expect(py(body, { TICKERS: 'AAPL', INCLUDE_PUBLISHED: '' })).toBe(200);
  const workflow = readFileSync(new URL('../.github/workflows/update-data.yml', import.meta.url), 'utf8');
  expect(workflow).toContain('INCLUDE_PUBLISHED: "1"');
});

test('an answer much smaller than the cached file keeps the file; MIN_SIZE_RATIO=0 writes it on purpose', () => {
  const body = [
    'fd.write_ticker_cache("AAPL", meta, facts(2000))',
    'before = (fd.DATA_DIR / "AAPL.json").stat().st_size',
    'try:',
    '    fd.write_ticker_cache("AAPL", meta, facts(100)); refused = False',
    'except ValueError:',
    '    refused = True',
    'print(json.dumps([refused, (fd.DATA_DIR / "AAPL.json").stat().st_size == before]))',
  ];
  expect(py(body)).toEqual([true, true]);
  expect(py(body, { MIN_SIZE_RATIO: '0' })).toEqual([false, false]);
});

test('a slightly smaller answer (restated filing) is written', () => {
  expect(py([
    'fd.write_ticker_cache("AAPL", meta, facts(2000))',
    'fd.write_ticker_cache("AAPL", meta, facts(1900))',
    'doc = json.loads((fd.DATA_DIR / "AAPL.json").read_text())',
    'print(json.dumps(len(doc["facts"]["us-gaap"]["Revenues"]["units"]["USD"])))',
  ])).toBe(1900);
});

test('a run fails when many companies fail, and not for the few that always do', () => {
  const body = (bad: number) => [
    'syms = [f"S{i}" for i in range(100)]',
    'for s in syms:',
    '    fd.write_ticker_cache(s, meta, facts(2000))',
    `answers = {s: (100 if i < ${bad} else 2001) for i, s in enumerate(syms)}`,
    'print(json.dumps(run(syms, answers)))',
  ];
  const env = { TICKERS: Array.from({ length: 100 }, (_, i) => `S${i}`).join(' '), MAX_FETCHES: '500' };
  expect(py(body(3), env)).toBe(0);
  expect(py(body(20), env)).toBe(1);
});
