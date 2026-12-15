/// <reference types="bun" />
/// <reference types="node" />
import { expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// The fetcher parses -h and -l before any data code runs (owner 2026-12-15: one set of flags in every update-data script)
const FETCHER = join(__dirname, '..', 'scripts', 'fundamentals-data.py');

function run(args: string[]) {
  const r = spawnSync('python3', [FETCHER, ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('-h prints the ENV block and the flags, exit 0', () => {
  const r = run(['-h']);
  expect(r.code).toBe(0);
  expect(r.out).toContain('MAX_FETCHES            max successful');
  expect(r.out).toContain('--limit');
  expect(r.out).toContain('for tests');
  expect(r.out).toContain('no -p: SEC requests run one at a time (REQUEST_SLEEP)');
});

test('a wrong -l value exits 2 with the one-line message', () => {
  expect(run(['-l', 'x'])).toMatchObject({ code: 2, err: "update-data: -l needs a positive number, got 'x'\n" });
  expect(run(['-l', '0']).code).toBe(2);
  expect(run(['-l'])).toMatchObject({ code: 2, err: "update-data: -l needs a positive number, got ''\n" });
  expect(run(['--limit=']).err).toBe("update-data: -l needs a positive number, got ''\n");
});

test('-l N, --limit N, --limit=N and -lN set MAX_FETCHES', () => {
  const code = `import sys, os, importlib.util
sys.argv = ['f'] + sys.argv[2:]
spec = importlib.util.spec_from_file_location('f', ${JSON.stringify(FETCHER)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.MAX_FETCHES)`;
  for (const args of [['-l', '3'], ['--limit', '3'], ['--limit=3'], ['-l3']]) {
    const r = spawnSync('python3', ['-c', code, 'x', ...args], { encoding: 'utf8', env: { ...process.env, MAX_FETCHES: '99' } });
    expect(r.stdout.trim()).toBe('3');
  }
});
