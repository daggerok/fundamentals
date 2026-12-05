/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The company header (UI review U4) and the provenance tooltip of a table cell (financial review F16) drawn on happy-dom:
// name, ticker, CIK, fiscal year end, currency, data source and cache date; one tooltip element for the page with the
// concept, form, filed date and a link to the filing on sec.gov, pinned by a click and closed with Esc
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
});
afterAll(() => {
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

const open = async (ticker: string, mode: 'Y' | 'Q' = 'Y', view: 'T' | 'C' = 'T') => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ ticker, dataSource: 'cache', view, mode });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
const chip = (name: string) => document.querySelector<HTMLElement>(`[data-chip="${name}"]`);
/** the cell of the row whose name starts with this text, in the column with this header */
const cell = (name: string, column: string): HTMLElement => {
  const tr = Array.from(document.querySelectorAll('tbody tr')).find((r) => r.querySelector('th')?.textContent?.startsWith(name));
  if (!tr) throw new Error(`no row ${name}`);
  const heads = Array.from(tr.closest('table')!.querySelectorAll('thead th')).map((th) => th.textContent ?? '');
  return tr.children[heads.indexOf(column)] as HTMLElement;
};
const mouse = async (type: 'mouseover' | 'mouseout', el: Element, related: Element | null = null) => {
  const { act } = await import('react');
  await act(async () => {
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, relatedTarget: related }));
  });
};
/** waits longer than the tooltip's hide delay, inside act so its timer's update is drawn */
const pause = async (ms = 250) => {
  const { act } = await import('react');
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
};
const tip = () => document.querySelector<HTMLElement>('[role="tooltip"]#provenance-tip');
const tipRow = (name: string) => tip()?.querySelector<HTMLElement>(`[data-tip-row="${name}"]`)?.textContent ?? null;

test('AAPL: the header names the company and says where and when its numbers come from', async () => {
  await open('AAPL');
  const header = document.querySelector('[data-company-header]')!;
  expect(header.querySelector('h2')!.textContent).toBe('Apple Inc.');
  expect(header.textContent).toContain('AAPL');
  // CIK is the link to the filings on EDGAR (one chip, so the header stays one line)
  expect(chip('cik')!.textContent).toBe('CIK0000320193');
  expect(chip('cik')!.getAttribute('href')).toBe('https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=320193');
  expect(chip('filings')).toBeNull();
  expect(chip('fye')!.textContent).toMatch(/^FY endSep 2\d$/);
  expect(chip('currency')!.textContent).toBe('CurrencyUSD');

  const updated = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'fundamentals', 'AAPL.json'), 'utf8')).updated as string;
  // the Data chip says the newest report the numbers come from, its tooltip the source, the fetch time and that report
  expect(chip('source')!.textContent).toMatch(/^DataSEC 10-[QK] 20\d\d-\d\d-\d\d$/);
  expect(chip('source')!.getAttribute('data-source')).toBe('cache');
  const [src, fetchedLine, newest] = chip('source')!.title.split('\n');
  expect(src).toBe('The published cache of SEC companyfacts (data/fundamentals)');
  expect(fetchedLine).toBe(`Fetched: ${new Date(updated).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`);
  expect(newest).toMatch(/^Newest filing: 10-[QK] filed 20\d\d-\d\d-\d\d(, period ended 20\d\d-\d\d-\d\d)?$/);
  // As of at the right end: when we fetched it, in the visitor's time (accounts readTime); the exact UTC time and the
  // newest filing, the date of the data, in its tooltip
  const asOf = document.querySelector<HTMLElement>('[data-company-header] [data-as-of]')!;
  expect(asOf.textContent).toBe(`As of ${new Date(updated).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`);
  // the stamp's tip is the exact UTC fetch time only: the filing is the Data chip's
  expect(asOf.title).toBe(`Fetched from SEC: ${updated.slice(0, 16).replace('T', ' ')} UTC`);
  expect(document.title).toBe('AAPL - Apple Inc. - fundamentals');
});

test('AAPL Y: a hover shows one tooltip with the concept, the 10-K and a link to the filing; leaving hides it', async () => {
  await open('AAPL');
  const revenue = cell('Revenue', '2025');
  expect(revenue.getAttribute('data-cell')).toBe('revenue');
  await mouse('mouseover', revenue);
  expect(document.querySelectorAll('[role="tooltip"]').length).toBe(1);
  expect(tip()!.textContent).toContain('Revenue, 2025');
  expect(tipRow('kind')).toBe('Valuereported');
  expect(tipRow('concept')).toContain('RevenueFromContractWithCustomerExcludingAssessedTax');
  expect(tipRow('form')).toMatch(/^Form10-K, filed \d{4}-\d{2}-\d{2}$/);
  const link = tip()!.querySelector<HTMLAnchorElement>('[data-tip-row="accn"] a')!;
  expect(link.getAttribute('href')).toMatch(/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/320193\/\d{18}\/$/);
  expect(link.getAttribute('target')).toBe('_blank');
  expect(revenue.hasAttribute('data-tip-on')).toBe(true);
  // another cell moves the one tooltip there
  const income = cell('Net Income', '2025');
  await mouse('mouseover', income);
  expect(document.querySelectorAll('[role="tooltip"]').length).toBe(1);
  expect(tip()!.textContent).toContain('Net Income, 2025');
  expect(revenue.hasAttribute('data-tip-on')).toBe(false);
  await mouse('mouseout', income, document.body);
  await pause();
  expect(tip() === null).toBe(true);
});

test('AAPL Y: a ratio says it is computed and how; an empty cell has no tooltip', async () => {
  await open('AAPL');
  await mouse('mouseover', cell('Gross Margin', '2025'));
  expect(tipRow('how')).toContain('Derived');
  expect(tipRow('concept')).toBeNull();
  expect(cell('ROE (avg)', '2007').hasAttribute('data-cell')).toBe(false);
});

test('AAPL Q: a derived Q4 links both filings it is built from; a click pins the tooltip, Esc closes it', async () => {
  await open('AAPL', 'Q');
  const q4 = cell('Revenue', '2026 Q4');
  const { key, press } = await kit();
  await press(q4);
  expect(tip()!.getAttribute('data-provenance-tip')).toBe('pinned');
  expect(tipRow('how')).toContain('FY minus 9 months');
  expect(tip()!.querySelectorAll('[data-tip-row="accn"] a').length).toBe(2);
  // pinned: leaving the cell keeps it
  await mouse('mouseout', q4, document.body);
  await pause();
  expect(tip()).not.toBeNull();
  await key('Escape');
  expect(tip()).toBeNull();
  // the TTM column says it is the sum of 4 quarters
  await mouse('mouseover', cell('Revenue', 'TTM'));
  expect(tipRow('how')).toContain('sum of the last 4 quarters');
});

test('ABBV: an n/m cell says why in its tooltip', async () => {
  await open('ABBV');
  await mouse('mouseover', cell('ROE (avg)', '2025'));
  expect(tip()!.textContent).toContain('n/m');
  expect(tipRow('note')).toBe('Not meaningful: equity is zero or negative');
});

test('the industry: the SIC description as a chip, its tooltip says the statements of a bank, an insurer, a REIT, a utility', async () => {
  await open('JPM');
  expect(chip('industry')!.textContent).toBe('IndustryNational commercial banks');
  const bank = chip('industry')!.title.split('\n');
  expect(bank[0]).toBe('National commercial banks, SIC 6021. Statements of: Bank');
  expect(bank[1]).toContain('net interest income, provisions, loans and deposits');
  // a bank's row has its formula in the cell tooltip too
  await mouse('mouseover', cell('Efficiency Ratio', '2025'));
  expect(tipRow('how')).toContain('Noninterest expense / revenue');
  await unmount?.();
  await open('NEE');
  expect(chip('industry')!.title).toContain('free cash flow is often negative by design');
  await unmount?.();
  // an industrial company: the chip, no note; BLK: a broker code without a bank's rows stays industrial and says so
  await open('AAPL');
  expect(chip('industry')!.textContent).toBe('IndustryElectronic computers');
  expect(chip('industry')!.title).not.toContain('\n');
  await unmount?.();
  await open('BLK');
  expect(chip('industry')!.title).toContain('Industrial statements: its facts have none of the rows of a bank');
  expect(chip('industry')!.title).not.toContain('\n');
});

test('the title group wraps on a phone: the verdict and the stars drop below the name, never squeezing it to a letter column', async () => {
  await open('AAPL');
  const h2 = document.getElementById('company-title')!;
  // happy-dom cannot lay out, so the classes that keep the name whole are asserted; the 2xl one-line row stays
  expect(h2.className).toContain('min-w-0');
  const group = h2.parentElement!.parentElement!;
  expect(group.className).toContain('flex-wrap');
  expect(group.className).toContain('2xl:flex-nowrap');
  expect(group.className).toContain('2xl:shrink-0');
});
