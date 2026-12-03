// Checks of config files and of main.tsx source text that have no render test yet; the menus, Prefer USD, the proxy
// dots and the proxy command are render tests (app-shell, search, load-errors .test.tsx; U34: the rest follows)
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { PROXY_COMMAND } from './app/sec-client';

const main = readFileSync(new URL('./main.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8');
// the Settings body moved out of main.tsx into its panel (P2-4); its source counts as the App's for these checks
const settings = readFileSync(new URL('./ui/SettingsPanel.tsx', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const updateWorkflow = readFileSync(
  new URL('../.github/workflows/update-data.yml', import.meta.url),
  'utf8',
);

describe('proxy guidance', () => {
  test('the one command the UI shows is the serve:proxy script (drawn by ui/ProxyHelp.tsx, render test in search.test.tsx)', () => {
    expect(PROXY_COMMAND).toBe('bun install -E && bun serve:proxy');
    expect(main).not.toContain('bunx local-cors-proxy');
    expect(main).not.toContain('bun serve:proxy');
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

describe('color theme settings', () => {
  test('exposes shared Emerald Ledger / Indigo Desk palettes with fundamentals default', () => {
    expect(main).toContain("type ColorThemeId = 'fundamentals' | 'options-desk'");
    expect(main).toContain("const DEFAULT_COLOR_THEME: ColorThemeId = 'fundamentals'");
    expect(main).toContain("normalizeColorTheme(prefs.colorTheme)");
    expect(main).toContain('setColorTheme(normalizeColorTheme(id))');
    expect(settings).toContain("t('settings.colorTheme', lang)");
    expect(main).toContain("'colorTheme.fundamentals': 'Emerald Ledger'");
    expect(main).toContain("'colorTheme.options-desk': 'Indigo Desk'");
    expect(settings).toContain('t(`colorTheme.${colorTheme}`, lang)');
    expect(main).toContain("dataset.palette = colorTheme");
    expect(main).toContain("ACCENT[colorTheme]");
    expect(css).toContain("data-palette='options-desk'");
  });
});

describe('companyfacts localStorage cache', () => {
  test('defers the write to idle time but writes synchronously on beforeunload', () => {
    expect(main).toContain('requestIdleCallback(run, { timeout: 2000 })');
    expect(main).toContain('setTimeout(run, 0)');
    expect(main).toContain('sc({ facts: factsCache, company }, true);');
    expect(main).toMatch(/function cc\(\) \{\n {2}cancelPendingCacheWrite\?\.\(\);/);
  });
});

describe('state safety', () => {
  test('beforeunload saves the color palette with the other preferences', () => {
    const effect = main.slice(main.indexOf("window.addEventListener('beforeunload', onLeave);"));
    const deps = effect.slice(effect.indexOf('}, ['), effect.indexOf(']);'));
    expect(deps).toContain('colorTheme');
  });

  test('search checks after every await that no newer search began', () => {
    const start = main.indexOf('const search = async');
    const body = main.slice(start, main.indexOf('\n  };\n', start));
    expect(body).toContain('const current = searchGuard.begin();');
    const awaits = body.match(/= await /g)?.length ?? 0;
    expect(awaits).toBeGreaterThan(0);
    expect(body.match(/if \(!current\(\)\) return;/g)?.length).toBe(awaits + 1); // + the catch block
    expect(body).toContain('if (current()) setLoading(false);');
  });

  test('processed data is derived once from the facts, not stored and recomputed by hand', () => {
    expect(main).not.toContain('setPd(');
    expect(main.match(/\bproc\(/g)).toHaveLength(1); // the useMemo; proc itself lives in app/process.ts
  });
});
