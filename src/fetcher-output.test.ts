/// <reference types="bun" />
/// <reference types="node" />
// scripts/fundamentals-data.py: console lines in the columns of the ETF brands, Stocks and gex (owner 2026-12-14), so the
// workspace scripts/update-data.sh shows every repo in one layout. Presentation only; SEC is never contacted
import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/fundamentals-data.py', import.meta.url));

/** runs `body` (python) with the fetcher loaded as `fd` and returns what it printed */
function py(body: string[]): string {
  const code = [
    'import importlib.util, sys, types',
    'sys.modules.setdefault("requests", types.ModuleType("requests"))',
    'spec = importlib.util.spec_from_file_location("fd", sys.argv[1])',
    'fd = importlib.util.module_from_spec(spec); spec.loader.exec_module(fd)',
    ...body,
  ].join('\n');
  return execFileSync('python3', ['-c', code, script], { encoding: 'utf8' });
}

const sp = (n: number) => ' '.repeat(n);
const C = `fundamentals${sp(4)}`;

test('ticker lines: repo column 14 and two spaces, n/N with n right-aligned to 4 and N left-aligned to 4, ticker 7, status 10, no brackets', () => {
  expect(py([
    'fd._item(7, 448, "META", "ok", "META.json (722409 B) SIC 7370")',
    'fd._item(8, 448, "GOOG", "fetch", "refresh CIK0001652044 (writes=7/500)")',
    'fd._item(3053, 7118, "HBNB", "no-facts", "404")',
    'fd._item(1, 2, "XYZ", "error")',
  ])).toBe([
    `${C}   7/448   META   ok        META.json (722409 B) SIC 7370`,
    `${C}   8/448   GOOG   fetch     refresh CIK0001652044 (writes=7/500)`,
    `${C}3053/7118  HBNB   no-facts  404`,
    `${C}   1/2     XYZ    error`,
    '',
  ].join('\n'));
});

test('word tags move to the status column under blank progress; every line of a message gets the column', () => {
  expect(py([
    'fd._note("done", "fetched=1 failed=0")',
    'fd._note("abort", "SEC 403\\n  hint line\\n")',
  ])).toBe([
    `${C}${sp(18)}done      fetched=1 failed=0`,
    `${C}${sp(18)}abort     SEC 403`,
    `${C}${sp(28)}  hint line`,
    'fundamentals',
    '',
  ].join('\n'));
});

test('_output_columns: brackets go, counter keeps its slash column, word tags become status, no tag gets blank columns', () => {
  expect(py([
    'for s in ["[   25/51   ] TROW   updated   cap", "[ 3053/7118 ] X", "[           ]        x", "[ done      ] 10 funds", "hello", "[main 1a2b3c4] msg"]:',
    '    print(fd._output_columns(s))',
  ])).toBe([
    '  25/51    TROW   updated   cap',
    '3053/7118  X',
    `${sp(18)}x`,
    `${sp(18)}done      10 funds`,
    `${sp(28)}hello`,
    `${sp(28)}[main 1a2b3c4] msg`,
    '',
  ].join('\n'));
});
