/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// Q mode drawn on happy-dom (financial review F6, F10, UI review U20): a TTM column at the newest end, a mark on the
// derived Q4 cells, return ratios on the trailing twelve months named so, charts with quarters only
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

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

const open = async (ticker: string, view: 'T' | 'C', mode: 'Y' | 'Q' = 'Q', qLine?: 'Q' | 'TTM') => {
  const { loadSaved, renderApp, savePrefs } = await kit();
  savePrefs({ ticker, dataSource: 'cache', view, mode, ...(qLine ? { qLine } : {}) });
  unmount = (await renderApp()).unmount;
  await loadSaved();
};
/** the column headers of the first table */
const headers = (): HTMLElement[] => Array.from(document.querySelector('thead')!.querySelectorAll<HTMLElement>('th')).slice(1);
/** the cells of the row whose name starts with this text, by column header */
const row = (name: string): Map<string, HTMLElement> => {
  const tr = Array.from(document.querySelectorAll('tbody tr')).find((r) => r.querySelector('th')?.textContent?.startsWith(name));
  if (!tr) throw new Error(`no row ${name}`);
  const heads = Array.from(tr.closest('table')!.querySelectorAll('thead th')).slice(1).map((th) => th.textContent ?? '');
  const cells = Array.from(tr.querySelectorAll<HTMLElement>('td'));
  return new Map(heads.map((head, i) => [head, cells[i]!]));
};
const number = (cell: HTMLElement | undefined) => cell?.textContent?.replace(/[^\d.,-]/g, '');

test('AAPL Q table: Q4 and FY columns, then TTM at the newest end with its tooltip', async () => {
  await open('AAPL', 'T');
  const labels = headers().map((th) => th.textContent);
  expect(labels.slice(-6)).toEqual(['2026 Q1', '2026 Q2', '2026 Q3', '2026 Q4', '2026 FY', 'TTM']);
  const ttm = headers().at(-1)!;
  expect(ttm.hasAttribute('data-ttm')).toBe(true);
  expect(ttm.getAttribute('title')).toBe('Trailing twelve months: the sum of the last 4 quarters');
  const revenue = row('Revenue');
  expect(number(revenue.get('2026 Q4'))).toBe('114,477');
  // the newest quarter is a Q4, so the TTM is the four quarters of fiscal 2026 = the year
  expect(number(revenue.get('TTM'))).toBe('478,834');
  // balances have no TTM
  expect(row('Total Assets').get('TTM')!.textContent).toBe('--');
});

test('a derived Q4 cell carries a mark that says how it was derived; reported cells carry none', async () => {
  await open('AAPL', 'T');
  const mark = row('Revenue').get('2026 Q4')!.querySelector('[data-derived]')!;
  expect(mark.getAttribute('data-derived')).toBe('fyMinus9m');
  expect(mark.getAttribute('title')).toBe('derived: FY minus 9 months');
  expect(row('Revenue').get('2026 Q3')!.querySelector('[data-derived]')).toBeNull();
  expect(row('Revenue').get('2026 FY')!.querySelector('[data-derived]')).toBeNull();
});

test('ROE and ROA are named TTM in Q mode and use the trailing net income over the average equity', async () => {
  await open('AAPL', 'T');
  const roe = row('ROE (TTM)');
  // 2026 Q3: (27,466 + 42,097 + 29,578 + 29,789) / ((65,830 + 107,520) / 2) = 148.75%, not 29,789 / 107,520 = 27.7%
  expect(number(roe.get('2026 Q3'))).toMatch(/^148\.[78]$/);
  expect(row('ROA (TTM)').get('2026 Q3')!.textContent).not.toBe('--');
  // margins stay per quarter: 29,789 / 109,417
  expect(number(row('Net Margin').get('2026 Q3'))).toBe('27.2');
});

/** the tooltip of a row's name, the way a keyboard user gets it: the keys mode on, the focus on its ⓘ (ui/ColumnHelp.tsx) */
const tipOf = async (label: string): Promise<string | undefined> => {
  const { act } = await import('react');
  const th = Array.from(document.querySelectorAll<HTMLElement>('tbody th')).find((h) => h.textContent?.startsWith(label));
  const link = th?.querySelector<HTMLButtonElement>('[data-guide-link]');
  if (!link) return undefined;
  document.documentElement.setAttribute('data-keys', '');
  await act(async () => link.focus());
  const text = document.querySelector('[data-column-tip] span')?.textContent ?? undefined;
  await act(async () => link.blur());
  document.documentElement.removeAttribute('data-keys');
  return text;
};

test('Y mode: no TTM, no Q4; ROE and ROA on average balances, named avg, the same as the FY column of Q mode (F6)', async () => {
  await open('AAPL', 'T', 'Y');
  expect(headers().some((th) => th.textContent === 'TTM')).toBe(false);
  expect(() => row('ROE (TTM)')).toThrow();
  // 132,175 / ((73,733 + 112,093) / 2)
  expect(number(row('ROE (avg)').get('2026'))).toBe('142.3');
  expect(await tipOf('ROE (avg)')).toContain('average of the opening and closing equity');
  expect(document.querySelector('[data-derived]')).toBeNull();
});

test('the new rows carry their formula as the tooltip of their name (F15)', async () => {
  await open('AAPL', 'T', 'Y');
  expect(await tipOf('EBITDA')).toBe('EBITDA = operating income + D&A');
  expect(await tipOf('Net Debt')).toContain('short-term investments (ShortTermInvestments');
  expect(await tipOf('DSO, days')).toContain('receivables / revenue x 365');
  expect(number(row('EBITDA').get('2026'))).toBe('171,486');
  expect(number(row('Revenue YoY').get('2026'))).toBe('15.1');
});

test('a bank shows its own rows instead of the industrial ratios (F17)', async () => {
  await open('JPM', 'T', 'Y');
  const names = Array.from(document.querySelectorAll('tbody th')).map((th) => th.textContent ?? '');
  for (const name of ['EBITDA', 'Gross Margin', 'Current Ratio', 'DSO, days', 'Free Cash Flow']) expect(names.some((n) => n.startsWith(name))).toBe(false);
  for (const name of ['Net Interest Income', 'Provision for Credit Losses', 'Efficiency Ratio', 'Loans', 'Deposits', 'Loans/Deposits']) expect(names.some((n) => n.startsWith(name))).toBe(true);
  expect(number(row('Revenue YoY').get('2025'))).toBe('2.8');
});

test('Q charts with Quarters chosen draw quarters only (no FY point) and the derived Q4 points hollow; the tip of one says how it was derived', async () => {
  await open('AAPL', 'C', 'Q', 'Q');
  const revenue = document.querySelector('[data-chart="Revenue"]')!;
  const periods = Array.from(revenue.querySelectorAll('[data-period]')).map((p) => p.textContent ?? '');
  expect(periods.length).toBeGreaterThan(1);
  periods.forEach((label) => expect(label).toMatch(/^\d{4} Q[1-4]$|^\d{4}-\d{2}-\d{2}$/));
  // the newest point is the 2026 Q4, not the 2026 FY that sorts after it
  expect(periods.at(-1)).toBe('2026 Q4');
  const derived = Array.from(revenue.querySelectorAll('circle[data-derived]'));
  expect(derived.length).toBeGreaterThan(5);
  expect(derived.at(-1)!.getAttribute('fill')).toBe('none');
  const { act } = await import('react');
  // happy-dom lays nothing out: a pointer far right is over the newest point
  await act(async () => {
    revenue.querySelector('svg[role="img"]')!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 9999, clientY: 50 }));
  });
  expect(revenue.querySelector('[data-chart-tip]')!.textContent).toEndWith('2026 Q4derived: FY minus 9 months');
  expect(document.querySelector('[data-chart="ROE (TTM)"]')).not.toBeNull();
});

test('Q charts draw the TTM line by default: smooth, no FY point, the head and the tip say the TTM; the period switch moves every chart and is saved', async () => {
  const { press } = await kit();
  await open('AAPL', 'C');
  const revenue = () => document.querySelector('[data-chart="Revenue"]')!;
  expect(revenue().querySelector('[data-ttm-line]')!.getAttribute('d')).toStartWith('M');
  expect(revenue().querySelector('circle[data-derived]')).toBeNull();
  expect(Array.from(revenue().querySelectorAll('[data-period]')).at(-1)!.textContent).toBe('2026 Q4');
  // the newest TTM point is the TTM column of the table: fiscal 2026 (Q4 ends with the year) 478.83B
  expect(revenue().querySelector('[data-chart-latest]')!.textContent).toStartWith('$478.83B');
  const { act } = await import('react');
  await act(async () => {
    revenue().querySelector('svg[role="img"]')!.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 9999, clientY: 50 }));
  });
  expect(revenue().querySelector('[data-chart-tip]')!.textContent).toBe('$478.83B 2026 Q4 TTM');
  // one period switch for the page, in the navbar, TTM chosen, one Tab stop; none in the card heads. The phone letter and
  // the word from sm up are both in the pill (CSS shows one)
  expect(document.querySelectorAll('[data-card] .card-head [data-period-choice]').length).toBe(0);
  const nav = document.querySelector('[data-navbar] [data-period-scope="page"]')!;
  const radios = Array.from(nav.querySelectorAll<HTMLElement>('[role="radio"]'));
  expect(radios.map((r) => [r.textContent, r.getAttribute('aria-checked'), r.tabIndex, (r as HTMLButtonElement).disabled])).toEqual([
    ['YAnnual', 'false', -1, false], ['QQuarters', 'false', -1, false], ['TTMTTM', 'true', 0, false],
  ]);
  await press(radios[1]!);
  expect(revenue().querySelector('[data-ttm-line]')).toBeNull();
  expect(revenue().querySelector('[data-chart-latest]')!.textContent).toStartWith('$114.48B');
  expect(document.querySelectorAll('[data-chart] [data-ttm-line]').length).toBe(0);
  expect(document.querySelector('[data-own-choice]')).toBeNull();
  expect((await kit()).readPrefs()).toMatchObject({ mode: 'Q', qLine: 'Q', periodOverrides: {} });
});

/** opens the big view of a chart, runs `fn` on its window and closes it (no Web Animations here, as in
 * dashboard-cards.test.tsx: the window opens and closes at once) */
const inBigView = async (chart: Element, fn: (win: Element) => Promise<void>) => {
  const { key, press } = await kit();
  const animate = Element.prototype.animate;
  (Element.prototype as { animate?: unknown }).animate = undefined;
  try {
    await press(chart.querySelector('[data-chart-expand]'));
    const win = document.querySelector('[role="dialog"]')!;
    await fn(win);
    await key('Escape');
  } finally {
    (Element.prototype as { animate?: unknown }).animate = animate;
  }
};

test('the period switch in the big view of a chart is that chart\'s own period: only its tile changes and is marked, a reload keeps it, the navbar resets it', async () => {
  const { loadSaved, press, readPrefs, renderApp } = await kit();
  await open('AAPL', 'C');
  const chart = (name: string) => document.querySelector(`[data-chart="${name}"]`)!;
  const ttmLines = () => Array.from(document.querySelectorAll('[data-chart]')).filter((c) => c.querySelector('[data-ttm-line]')).map((c) => c.getAttribute('data-chart'));
  const before = ttmLines();
  expect(before).toContain('Revenue');
  expect(before).toContain('Net Income');
  await inBigView(chart('Revenue'), async (win) => {
    expect(win.querySelector('[data-zoom-tools] [data-period-choice]')!.getAttribute('data-period-choice')).toBe('TTM');
    await press(win.querySelector('[data-zoom-tools] [data-period-choice] [data-pill="Q"]'));
    // the window stays open and draws the quarters
    expect(win.querySelector('[data-chart-big] [data-ttm-line]')).toBeNull();
    expect(win.querySelector('[data-zoom-tools] [data-chart-latest]')!.textContent).toStartWith('$114.48B');
  });
  // only Revenue left the TTM line; its tile says Quarters with the tip, the navbar still says TTM
  expect(ttmLines()).toEqual(before.filter((n) => n !== 'Revenue'));
  expect(chart('Revenue').querySelector('[data-chart-latest]')!.textContent).toStartWith('$114.48B');
  const mark = chart('Revenue').querySelector('[data-own-choice]')!;
  expect(mark.textContent).toBe('Quarters');
  expect(mark.getAttribute('title')).toBe('Own choice of this chart, the navbar resets it');
  expect(document.querySelectorAll('[data-own-choice]').length).toBe(1);
  expect(document.querySelector('[data-period-scope="page"]')!.getAttribute('data-period-choice')).toBe('TTM');
  expect(readPrefs()).toMatchObject({ qLine: 'TTM', periodOverrides: { revenue: 'Q' } });

  // a reload keeps the chart's own line
  await unmount?.();
  unmount = (await renderApp()).unmount;
  await loadSaved();
  expect(ttmLines()).toEqual(before.filter((n) => n !== 'Revenue'));
  expect(chart('Revenue').querySelector('[data-own-choice]')!.textContent).toBe('Quarters');

  // back to the navbar's value in the big view: no own choice, no mark
  await inBigView(chart('Revenue'), async (win) => {
    await press(win.querySelector('[data-zoom-tools] [data-period-choice] [data-pill="TTM"]'));
  });
  expect(document.querySelector('[data-own-choice]')).toBeNull();
  expect(readPrefs().periodOverrides).toEqual({});

  // own choices on two charts, then the navbar: every chart follows it again, the marks are gone
  await inBigView(chart('Revenue'), async (win) => { await press(win.querySelector('[data-zoom-tools] [data-period-choice] [data-pill="Q"]')); });
  await inBigView(chart('Net Income'), async (win) => { await press(win.querySelector('[data-zoom-tools] [data-period-choice] [data-pill="Q"]')); });
  expect(document.querySelectorAll('[data-own-choice]').length).toBe(2);
  await press(document.querySelector('[data-period-scope="page"] [data-pill="TTM"]'));
  expect(document.querySelector('[data-own-choice]')).toBeNull();
  expect(ttmLines()).toEqual(before);
  expect(readPrefs()).toMatchObject({ qLine: 'TTM', periodOverrides: {} });
});

test('on an annual page the big view of a chart draws Quarters or TTM for that chart alone; a balance has TTM off; the table has TTM off', async () => {
  const { press, readPrefs } = await kit();
  await open('AAPL', 'C', 'Y');
  const chart = (name: string) => document.querySelector(`[data-chart="${name}"]`)!;
  const pagePills = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-navbar] [data-period-scope="page"] [role="radio"]'));
  expect(pagePills().map((b) => b.disabled)).toEqual([false, false, false]);
  expect(document.querySelector('[data-period-scope="page"]')!.getAttribute('data-period-choice')).toBe('Y');
  // the annual Revenue ends with fiscal 2026
  expect(chart('Revenue').querySelector('[data-chart-latest]')!.textContent).toStartWith('$478.83B');
  await inBigView(chart('Revenue'), async (win) => {
    const pills = Array.from(win.querySelectorAll<HTMLButtonElement>('[data-zoom-tools] [data-period-scope="chart"] [role="radio"]'));
    expect(pills.map((b) => b.disabled)).toEqual([false, false, false]);
    await press(win.querySelector('[data-zoom-tools] [data-period-choice] [data-pill="Q"]'));
    expect(win.querySelector('[data-zoom-tools] [data-chart-latest]')!.textContent).toStartWith('$114.48B');
  });
  // only Revenue draws its quarters, marked; the page stays annual
  expect(chart('Revenue').querySelector('[data-own-choice]')!.textContent).toBe('Quarters');
  expect(Array.from(chart('Revenue').querySelectorAll('[data-period]')).at(-1)!.textContent).toBe('2026 Q4');
  expect(chart('Net Income').querySelector('[data-own-choice]')).toBeNull();
  expect(readPrefs()).toMatchObject({ mode: 'Y', periodOverrides: { revenue: 'Q' } });
  // a balance: its TTM is the quarter itself, so TTM is off with the reason
  await inBigView(chart('Total Assets'), async (win) => {
    const ttm = win.querySelector<HTMLButtonElement>('[data-zoom-tools] [data-period-choice] [data-pill="TTM"]')!;
    expect(ttm.disabled).toBe(true);
    expect(ttm.title).toEndWith(': A balance is a point in time: its TTM is the quarter itself');
  });
  // the navbar puts every chart back on the page's period
  await press(document.querySelector('[data-period-scope="page"] [data-pill="Y"]'));
  expect(document.querySelector('[data-own-choice]')).toBeNull();
  expect(readPrefs()).toMatchObject({ mode: 'Y', periodOverrides: {} });
  await unmount?.();
  await open('AAPL', 'T', 'Q');
  expect(pagePills().map((b) => b.disabled)).toEqual([false, false, true]);
  expect(pagePills()[2]!.title).toEndWith(': Only for the charts: the table has its own TTM column');
  // the saved TTM shows as Quarters in the table, what it draws
  expect(document.querySelector('[data-period-scope="page"]')!.getAttribute('data-period-choice')).toBe('Q');
});

test('the Q table tints its totals (each FY and the TTM), keeps a derived number as plain text in place, and has no scrollbar of its own', async () => {
  await open('AAPL', 'T');
  const heads = headers();
  const totals = heads.filter((th) => th.hasAttribute('data-total')).map((th) => th.textContent);
  expect(totals.length).toBeGreaterThan(3);
  totals.forEach((text) => expect(text).toMatch(/^\d{4} FY$|^TTM$/));
  heads.filter((th) => /Q[1-4]$/.test(th.textContent ?? '')).forEach((th) => expect(th.hasAttribute('data-total')).toBe(false));
  expect(row('Revenue').get('2026 FY')!.classList.contains('col-total')).toBe(true);
  expect(row('Revenue').get('TTM')!.classList.contains('col-total')).toBe(true);
  expect(row('Revenue').get('2026 Q3')!.classList.contains('col-total')).toBe(false);
  // the derived Q4: the number itself carries the mark, no extra glyph in the cell
  const q4 = row('Revenue').get('2026 Q4')!;
  expect(q4.textContent).toBe(q4.querySelector('[data-derived]')!.textContent);
  expect(q4.textContent).toBe('114,477');
  expect(document.querySelector('[data-table-box]')!.classList.contains('scrollbar-hidden')).toBe(true);
});
