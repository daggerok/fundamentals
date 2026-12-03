/// <reference types="bun" />
/// <reference types="node" />
// Checks of config, not of markup (moved from ui-shell.test.ts when its source-text checks became render tests, UI review
// U34): the one proxy command the UI shows (drawn by ui/ProxyHelp.tsx, render test in search.test.tsx) is the serve:proxy
// script, both relays start without recursion, and the SEC cache workflow runs only by hand
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROXY_COMMAND } from '../app/sec-client';

const root = join(__dirname, '..', '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const updateWorkflow = readFileSync(join(root, '.github', 'workflows', 'update-data.yml'), 'utf8');

describe('proxy guidance', () => {
  test('the one command the UI shows is the serve:proxy script', () => {
    expect(PROXY_COMMAND).toBe('bun install -E && bun serve:proxy');
    expect(pkg.scripts['serve:proxy']).toBeDefined();
  });

  test('starts both User-Agent-aware Bun relays without recursive serve scripts', () => {
    expect(pkg.scripts.serve).toBe('npm-run-all --parallel serve:app serve:proxy');
    expect(pkg.scripts['serve:proxy']).toBe('npm-run-all --parallel serve:proxy:*');
    expect(pkg.scripts['serve:proxy:www']).toContain('MODE=www PORT=8011 bun ./scripts/fundamentals-local-proxy.ts');
    expect(pkg.scripts['serve:proxy:data']).toContain('MODE=data PORT=8012 bun ./scripts/fundamentals-local-proxy.ts');
  });
});

describe('SEC cache schedule', () => {
  test('runs only by hand (no schedule, owner 2026-11-14) with the half-second request delay', () => {
    expect(updateWorkflow).not.toMatch(/^\s*schedule:/m);
    expect(updateWorkflow).not.toMatch(/^\s*-?\s*cron:/m);
    expect(updateWorkflow).toContain('workflow_dispatch:');
    expect(updateWorkflow).toContain('MAX_FETCHES: "500"');
    expect(updateWorkflow).toContain('MAX_RETRIES: "2"');
    expect(updateWorkflow).toContain('REQUEST_SLEEP: "0.5"');
  });
});
