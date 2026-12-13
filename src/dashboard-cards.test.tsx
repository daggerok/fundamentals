/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The dashboard as cards (UI review U34, U35) drawn on happy-dom: ⤢ opens a section big in a modal window, Esc puts it
// back and the focus returns to ⤢ (the accounts a11y test); a keystroke in the search draws no section card again
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { BAR } from './ui/bar';

const log = console.log;
let animate: unknown;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
  // the window appears and goes without its animation, as with reduced motion
  animate = Element.prototype.animate;
  (Element.prototype as { animate?: unknown }).animate = undefined;
});
afterAll(() => {
  (Element.prototype as { animate?: unknown }).animate = animate;
  console.log = log;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
beforeEach(async () => {
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  stubFetch();
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});

const open = async (prefs: Record<string, unknown>) => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ dataSource: 'cache', ...prefs });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');

test('the company header is a bar like the navbar, each section a card; a section card has its title, its unit and ⤢', async () => {
  await open({ ticker: 'AAPL', view: 'T', mode: 'Y' });
  // one line of the navbar's look and height (owner 2026-12-03), the same class list as the navbar (ui/bar.ts)
  expect(document.querySelector('[data-company-header]')!.className).toContain(BAR);
  expect(document.querySelector('[data-navbar] header')!.className).toContain(BAR);
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-card^="section."]'));
  expect(cards.map((c) => c.querySelector('h2')!.textContent)).toEqual(['📊 Income Statement', '💰 Cash Flow', '🏦 Balance Sheet', '📈 Per Share & Other', '💵 Dividends']);
  cards.forEach((c) => expect(c.querySelector('[data-expand]')!.getAttribute('title')).toBe('Open big'));
  expect(cards[0]!.querySelector('[data-section-unit]')!.textContent).toBe('USD, millions');
});

test('⤢ opens the section big in a modal window; Esc closes it and gives the focus back to ⤢', async () => {
  const { key, press } = await kit();
  await open({ ticker: 'AAPL', view: 'T', mode: 'Y' });
  const expand = document.querySelector<HTMLElement>('[data-card] [data-expand]')!;
  expand.focus();
  await press(expand);
  const win = dialog()!;
  expect(win.getAttribute('aria-modal')).toBe('true');
  expect(win.getAttribute('aria-label')).toBe('📊 Income Statement');
  // the same table, its unit next to ✕, the focus on ✕
  expect(win.querySelector('[data-table-box] tbody tr')).not.toBeNull();
  expect(win.querySelector('[data-zoom-tools] [data-section-unit]')!.textContent).toBe('USD, millions');
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Close');
  await key('Escape');
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(expand);
});

test('a section without data keeps ⤢ (controls always shown); its big view says why too', async () => {
  const { press, stubFetch } = await kit();
  // AAPL with its revenue facts only: the cash flow, balance sheet and per share sections have no row
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const aapl = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'fundamentals', 'AAPL.json'), 'utf8'));
  const gaap = aapl.facts['us-gaap'] as Record<string, unknown>;
  aapl.facts['us-gaap'] = Object.fromEntries(Object.entries(gaap).filter(([k]) => k.startsWith('Revenue')));
  stubFetch((url) => (url.endsWith('/AAPL.json') ? new Response(JSON.stringify(aapl), { status: 200 }) : null));
  await open({ ticker: 'AAPL', view: 'T', mode: 'Y' });
  expect(document.querySelectorAll('[data-card] [data-expand]').length).toBe(5);
  const empty = document.querySelector('[data-section-empty]')!.closest('[data-card]')!;
  await press(empty.querySelector('[data-expand]'));
  expect(dialog()!.querySelector('[data-section-empty]')!.textContent).toContain('The company reports none of these metrics in this mode');
});

test('typing in the search or opening a panel draws no section card again and processes no facts; a new period does both once', async () => {
  const { press, typeTicker } = await kit();
  const { sectionCardDraws } = await import('./ui/SectionCard');
  const { procRuns } = await import('./app/process');
  await open({ ticker: 'AAPL', view: 'C', mode: 'Y' });
  const before = sectionCardDraws();
  const processed = procRuns();
  await typeTicker('MS');
  await typeTicker('MSF');
  await typeTicker('MSFT');
  expect(document.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe('MSFT');
  expect(sectionCardDraws()).toBe(before);
  // the App draws again for its panel, the memo keeps the cards
  await press(document.querySelector('[aria-controls="settings-wrap"]'));
  await press(document.querySelector('[aria-controls="debug-wrap"]'));
  expect(sectionCardDraws()).toBe(before);
  // the theme and the view draw again from the same processed facts
  await press(document.querySelector('[data-theme-button]'));
  await press(document.querySelector('[role="switch"]'));
  expect(procRuns()).toBe(processed);
  await press(document.querySelector('[role="radio"][data-pill="Q"]'));
  expect(sectionCardDraws()).toBeGreaterThan(before);
  expect(procRuns()).toBe(processed + 1);
});

test('Charts view: no ⤢ in a section card head, a ⤢ at the end of every chart head (owner 2026-12-03)', async () => {
  await open({ ticker: 'AAPL', view: 'C', mode: 'Y' });
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-card^="section."]'));
  expect(cards.length).toBe(5);
  cards.forEach((c) => expect(c.querySelector('.card-head [data-expand]')).toBeNull());
  const charts = Array.from(document.querySelectorAll<HTMLElement>('[data-chart]'));
  expect(charts.length).toBeGreaterThan(10);
  charts.forEach((c) => {
    const button = c.querySelector<HTMLElement>('[data-chart-expand]')!;
    expect(button.getAttribute('title')).toBe('Open big');
    expect(button.getAttribute('aria-label')).toBe(`Open ${c.getAttribute('data-chart')} big`);
    // the last thing of the head: after the name and the latest value
    expect(button.parentElement!.lastElementChild).toBe(button);
  });
});

test('a chart ⤢ opens that one chart big with its name, latest value and hover tip; Esc gives the focus back to its ⤢', async () => {
  const { key } = await kit();
  const { act } = await import('react');
  await open({ ticker: 'AAPL', view: 'C', mode: 'Y' });
  const revenue = document.querySelector<HTMLElement>('[data-chart="Revenue"]')!;
  const expand = revenue.querySelector<HTMLElement>('[data-chart-expand]')!;
  expand.focus();
  await (await kit()).press(expand);
  const win = dialog()!;
  expect(win.getAttribute('aria-label')).toBe('Revenue');
  expect(win.querySelectorAll('[data-chart-big] svg[role="img"]').length).toBe(1);
  // the full screen view: the chart sits in the box that takes the room under the head; with no layout here its height
  // is the fallback from the window's size (app/chart-size.ts)
  const { bigFallback } = await import('./app/chart-size');
  expect(win.querySelector('[data-chart-room] > [data-chart-big] svg')!.getAttribute('height')).toBe(String(bigFallback(window.innerWidth, window.innerHeight)));
  expect(win.querySelector('[data-zoom-tools] [data-chart-latest]')!.textContent).toBe(revenue.querySelector('[data-chart-latest]')!.textContent);
  // the section's other charts stay in the card
  expect(win.querySelector('[data-chart]')).toBeNull();
  const svg = win.querySelector<SVGSVGElement>('[data-chart-big] svg')!;
  await act(async () => { svg.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 0 })); });
  expect(win.querySelector('[data-chart-tip]')).not.toBeNull();
  expect(document.activeElement?.getAttribute('aria-label')).toBe('Close');
  await key('Escape');
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(expand);
});
