/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Export of a section card drawn on happy-dom over the cached AAPL file: the clipboard gets the table (tab-separated) of exactly the
// rows and periods of the table, the file has the name <TICKER>-<section>-<Y|Q|I>.csv; the same in Q mode with TTM
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
const copied: string[] = [];
const saved: Array<{ name: string; text: string }> = [];
let blobText = '';
const RealBlob = Blob;
const realCreate = URL.createObjectURL;
const realRevoke = URL.revokeObjectURL;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s: string) => { copied.push(s); } } });
  // the file: the text of the Blob and the name of the link the download clicks
  const PageBlob = Blob;
  (globalThis as { Blob: unknown }).Blob = class extends PageBlob {
    constructor(parts: BlobPart[], opts?: BlobPropertyBag) { super(parts, opts); blobText = String(parts[0]); }
  };
  URL.createObjectURL = () => 'blob:csv';
  URL.revokeObjectURL = () => {};
  HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) { saved.push({ name: this.download, text: blobText }); };
});
afterAll(() => {
  console.log = log;
  GlobalRegistrator.unregister();
  (globalThis as { Blob: unknown }).Blob = RealBlob;
  URL.createObjectURL = realCreate;
  URL.revokeObjectURL = realRevoke;
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
beforeEach(async () => {
  const { removeAppKeys, stubFetch } = await kit();
  removeAppKeys();
  stubFetch();
  copied.length = 0;
  saved.length = 0;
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
const card = (key: string) => document.querySelector<HTMLElement>(`[data-card="${key}"]`)!;
const exportOf = async (key: string, item: 'clipboard' | 'file') => {
  const { press } = await kit();
  await press(card(key).querySelector('[data-menu] [aria-haspopup="menu"]'));
  await press(card(key).querySelector(`[data-menu-item="${item}"]`));
};
/** the table of a card as the screen shows it: the period headers and, per row, its name and its cells */
const tableOf = (key: string) => {
  const box = card(key).querySelector('[data-table-box]')!;
  const heads = Array.from(box.querySelectorAll('thead th')).slice(1).map((th) => th.textContent);
  const rows = Array.from(box.querySelectorAll('tbody tr')).map((tr) => ({ name: tr.querySelector('th')!.textContent, cells: Array.from(tr.querySelectorAll('td')).map((td) => td.textContent) }));
  return { heads, rows };
};
const parseTsv = (tsv: string) => tsv.trimEnd().split('\n').map((line) => line.split('\t'));
const parse = (csv: string) => csv.trimEnd().split('\n').map((line) => (line.match(/("([^"]|"")*"|[^,]*)(,|$)/g) ?? []).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')).slice(0, -1));

test('every section card has the Export icon with the word in its tooltip; the clipboard gets its table tab-separated, one line per period, one column per row', async () => {
  const { until } = await kit();
  await open({ ticker: 'AAPL', view: 'T', mode: 'Y' });
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-card^="section."]'));
  cards.forEach((c) => {
    const button = c.querySelector<HTMLElement>('[data-menu] [aria-haspopup="menu"]')!;
    // an icon, no text: the word is the tooltip and the name a screen reader says (owner 2026-12-04)
    expect(button.textContent).toBe('');
    expect(button.querySelector('svg')).not.toBeNull();
    expect(button.title).toBe('Export: the table of this section into the clipboard for a spreadsheet, or as a CSV file');
    expect(button.getAttribute('aria-label')).toBe(button.title);
  });
  await exportOf('section.income', 'clipboard');
  await until(() => copied.length === 1, 'the copy');
  // tabs, not commas: Google Sheets pastes it as columns
  expect(copied[0]!.split('\n')[0]).toContain('\t');
  const csv = parseTsv(copied[0]!);
  const shown = tableOf('section.income');
  // the header: Period, Period end, every row of the table with its unit, Notes
  expect(csv[0]![0]).toBe('Period');
  expect(csv[0]![1]).toBe('Period end');
  expect(csv[0]![csv[0]!.length - 1]).toBe('Notes');
  expect(csv[0]!.length).toBe(shown.rows.length + 3);
  expect(csv[0]![2]).toBe('Revenue (USD, millions)');
  expect(csv[0]).toContain('EPS diluted (USD per share)');
  expect(csv[0]).toContain('Gross Margin (%)');
  // the periods of the table, oldest first
  expect(csv.slice(1).map((l) => l[0])).toEqual(shown.heads);
  // the values: the screen's numbers without the formatting (money in millions)
  const revenue = shown.rows[0]!.cells;
  csv.slice(1).forEach((line, j) => {
    const screen = revenue[j]!.replace(/,/g, '');
    if (screen === '--') expect(line[2]).toBe('');
    else expect(Math.abs(Number(line[2]) - Number(screen))).toBeLessThan(0.5);
  });
  // the button says it worked: ✓ and Copied as its tooltip
  expect(card('section.income').querySelector<HTMLElement>('[data-menu] [aria-haspopup="menu"]')!.title).toBe('Copied');
});

test('the file is named <TICKER>-<section>-<Y|Q|I>.csv; Q mode has the TTM line and notes the derived Q4 values', async () => {
  await open({ ticker: 'AAPL', view: 'C', mode: 'Q' });
  await exportOf('section.cash', 'file');
  expect(saved.map((s) => s.name)).toEqual(['AAPL-cash-Q.csv']);
  const csv = parse(saved[0]!.text);
  expect(csv[csv.length - 1]![0]).toBe('TTM');
  expect(csv[csv.length - 1]![1]).toBe('');
  const notes = csv.slice(1).map((l) => l[l.length - 1]);
  expect(notes.some((n) => n!.includes('(derived: FY minus 9 months)'))).toBe(true);
});
