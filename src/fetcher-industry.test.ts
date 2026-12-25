/// <reference types="bun" />
/// <reference types="node" />
// scripts/fundamentals-data.py: the industry of a company (SIC code and description) from its SEC submissions record,
// stored in the cache wrapper beside the facts. Run against fake answers; SEC is never contacted
import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withTestDir } from './test-dir';

const script = fileURLToPath(new URL('../scripts/fundamentals-data.py', import.meta.url));

/** runs `body` (python) with the fetcher loaded as `fd`, DATA_DIR in a fresh test folder; prints JSON back */
function py(body: string[]): any {
  const code = [
    'import importlib.util, json, sys, types',
    'from pathlib import Path',
    'sys.modules.setdefault("requests", types.ModuleType("requests"))',
    'spec = importlib.util.spec_from_file_location("fd", sys.argv[1])',
    'fd = importlib.util.module_from_spec(spec); spec.loader.exec_module(fd)',
    'fd.DATA_DIR = Path(sys.argv[2])',
    ...body,
  ].join('\n');
  const out = withTestDir('fetcher-industry', (dir) => execFileSync('python3', ['-c', code, script, dir], { encoding: 'utf8' }));
  return JSON.parse(out.trim().split('\n').pop()!);
}

test('industry_of keeps the SIC code and its description, only when SEC fills them', () => {
  expect(py([
    'print(json.dumps([',
    '  fd.industry_of({"sic": "6021", "sicDescription": "NATIONAL COMMERCIAL BANKS", "name": "JPMORGAN CHASE & CO", "filings": {}}),',
    '  fd.industry_of({"sic": "", "sicDescription": ""}),',
    '  fd.industry_of({"sic": 6798}),',
    '  fd.industry_of(None),',
    ']))',
  ])).toEqual([{ sic: '6021', sicDescription: 'NATIONAL COMMERCIAL BANKS' }, {}, { sic: '6798' }, {}]);
});

test('fetch_submissions: no record gives none, a 403 stops the run, another failure keeps the cached industry', () => {
  expect(py([
    'path = fd.DATA_DIR / "JPM.json"',
    'path.write_text(json.dumps({"symbol": "JPM", "sic": "6021", "sicDescription": "NATIONAL COMMERCIAL BANKS", "facts": {}}))',
    'def answer(kind):',
    '    def get(session, url):',
    '        assert url == "https://data.sec.gov/submissions/CIK0000019617.json", url',
    '        if kind == "ok": return {"sic": "6022", "sicDescription": "STATE COMMERCIAL BANKS"}',
    '        if kind == "404": raise FileNotFoundError(url)',
    '        if kind == "403": raise fd.SecForbidden("403")',
    '        raise RuntimeError("timeout")',
    '    return get',
    'out = {}',
    'for kind in ("ok", "404", "timeout"):',
    '    fd._get_json = answer(kind)',
    '    out[kind] = fd.industry_of(fd.fetch_submissions(None, "0000019617", path))',
    'fd._get_json = answer("403")',
    'try:',
    '    fd.fetch_submissions(None, "0000019617", path); out["403"] = "went on"',
    'except fd.SecForbidden:',
    '    out["403"] = "stopped"',
    'print(json.dumps(out))',
  ])).toEqual({
    ok: { sic: '6022', sicDescription: 'STATE COMMERCIAL BANKS' },
    '404': {},
    timeout: { sic: '6021', sicDescription: 'NATIONAL COMMERCIAL BANKS' },
    '403': 'stopped',
  });
});

test('write_ticker_cache puts the industry beside the facts, and leaves it out when there is none', () => {
  expect(py([
    'rows = [{"end": f"{y}-12-31", "val": y, "form": "10-K", "fy": y, "fp": "FY", "filed": f"{y + 1}-02-01"} for y in range(1900, 2000)]',
    'raw = {"entityName": "x", "facts": {"us-gaap": {"NetIncomeLoss": {"units": {"USD": rows}}}}}',
    'meta = {"cik": "0000019617", "title": "JPMORGAN CHASE & CO"}',
    'a = json.loads(fd.write_ticker_cache("A", meta, raw, {"sic": "6021", "sicDescription": "NATIONAL COMMERCIAL BANKS"}).read_text())',
    'b = json.loads(fd.write_ticker_cache("B", meta, raw).read_text())',
    'print(json.dumps({"a": [a.get("sic"), a.get("sicDescription"), list(a)[-1]], "b": ["sic" in b, "sicDescription" in b]}))',
  ])).toEqual({ a: ['6021', 'NATIONAL COMMERCIAL BANKS', 'facts'], b: [false, false] });
});
