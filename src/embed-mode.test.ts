/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The embed mode drawn on happy-dom (app/embed.ts, ui/EmbedApp.tsx): only the company and its sections, the published
// cache only, the height and a missing company told to the page around it, the theme and the language of the address
// for this page only
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

const log = console.log;
let rect: unknown;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
  // happy-dom lays nothing out: the embed root says how tall it is by what it holds
  rect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function (this: Element) {
    const h = this.getAttribute('data-embed') === 'ready' ? 2345.5 : this.getAttribute('data-embed') === 'loading' ? 600 : 0;
    return { x: 0, y: 0, top: 0, left: 0, right: 800, bottom: h, width: 800, height: h, toJSON: () => ({}) } as DOMRect;
  };
});
afterAll(() => {
  console.log = log;
  Element.prototype.getBoundingClientRect = rect as typeof Element.prototype.getBoundingClientRect;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
let posted: unknown[] = [];
let postMessage: unknown;
beforeEach(async () => {
  (await kit()).removeAppKeys();
  posted = [];
  // outside a frame window.parent is the page itself
  postMessage = window.parent.postMessage;
  (window.parent as { postMessage: unknown }).postMessage = (m: unknown, origin: string) => posted.push([m, origin]);
});
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (window.parent as { postMessage: unknown }).postMessage = postMessage;
  (await kit()).removeAppKeys();
  (await import('./app/i18n')).reloadLang();
});

/** what main.tsx does for an embed address */
async function draw(url: string): Promise<string[]> {
  const { act, createElement } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { stubFetch } = await kit();
  const calls = stubFetch();
  history.replaceState(null, '', url);
  const { readEmbed } = await import('./app/embed');
  const { reloadLang, showLang } = await import('./app/i18n');
  reloadLang();
  const embed = readEmbed(location.search)!;
  if (embed.lang) showLang(embed.lang);
  const { EmbedApp } = await import('./ui/EmbedApp');
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(createElement(EmbedApp, { embed })));
  unmount = () => act(async () => root.unmount());
  return calls;
}

const of = (type: string) => posted.filter((p) => (p as [{ type: string }])[0].type === type);

test('embed shows the company and its sections only: no navbar, search, panels or footer; the cache only', async () => {
  const { until } = await kit();
  const calls = await draw('/?t=NFLX&embed=1&theme=dark');
  await until(() => document.querySelectorAll('[data-card] h2').length > 0, 'the sections');
  expect(document.querySelector('[data-company-header] h2')?.textContent).toBe('NETFLIX INC');
  expect(document.querySelector('[data-navbar]')).toBeNull();
  expect(document.querySelector('header')).toBeNull();
  expect(document.querySelector('footer')).toBeNull();
  expect(document.querySelector('input')).toBeNull();
  expect(document.querySelector('[aria-label="Settings"]')).toBeNull();
  expect(document.querySelector('#settings-wrap, #debug-wrap')).toBeNull();
  // no Compare in a frame; links that leave open a new tab
  expect(document.querySelector('[data-chip="compare"]')).toBeNull();
  document.querySelectorAll('a[href]').forEach((a) => expect(a.getAttribute('target')).toBe('_blank'));
  // annual charts by default
  expect(document.querySelectorAll('[data-chart]').length).toBeGreaterThan(0);
  // the published file and Stocks' coverage check, never a proxy or SEC
  expect(calls.filter((u) => !u.includes('/data/fundamentals/') && !u.includes('/Stocks/api/'))).toEqual([]);
  expect(calls.filter((u) => u.includes('/data/fundamentals/'))).toEqual(['http://127.0.0.1:1234/data/fundamentals/NFLX.json']);
});

test('embed tells the page around it the height of its content on each change, to any origin', async () => {
  const { until } = await kit();
  await draw('/?t=NFLX&embed=1');
  await until(() => document.querySelector('[data-embed="ready"]') !== null, 'the sections');
  expect(of('fundamentals:height')).toEqual([
    [{ type: 'fundamentals:height', ticker: 'NFLX', height: 600 }, '*'],
    [{ type: 'fundamentals:height', ticker: 'NFLX', height: 2346 }, '*'],
  ]);
  expect(of('fundamentals:missing')).toEqual([]);
});

test('a company without published data is told once as missing and draws nothing', async () => {
  const { settle, until } = await kit();
  await draw('/?t=ZZZZ&embed=1&theme=dark');
  await until(() => of('fundamentals:missing').length > 0, 'the missing message');
  await settle();
  expect(of('fundamentals:missing')).toEqual([[{ type: 'fundamentals:missing', ticker: 'ZZZZ' }, '*']]);
  expect(document.getElementById('root')!.innerHTML).toBe('');
});

test('no ticker or a junk one is missing too', async () => {
  const { until } = await kit();
  await draw('/?t=%3Cb%3E&embed=1');
  await until(() => of('fundamentals:missing').length > 0, 'the missing message');
  expect(of('fundamentals:missing')).toEqual([[{ type: 'fundamentals:missing', ticker: '' }, '*']]);
});

test('the language of the address is this page only: the saved choices stay as they were', async () => {
  const { savePrefs, until } = await kit();
  savePrefs({ ticker: 'AAPL', mode: 'Q', view: 'T', dataSource: 'live' });
  localStorage.setItem('fundamentals-theme', 'light');
  localStorage.setItem('fundamentals.lang', 'en');
  const before = Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]);
  await draw('/?t=NFLX&embed=1&theme=dark&lang=ru');
  await until(() => document.querySelectorAll('[data-card] h2').length > 0, 'the sections');
  // Russian on the page, annual charts whatever the saved period and view say
  expect(document.documentElement.lang).toBe('ru');
  expect(document.body.textContent).toContain('Отчёт о прибылях');
  expect(document.querySelectorAll('[data-chart]').length).toBeGreaterThan(0);
  expect(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])).toEqual(before);
});

test('embed head=0: the sections without the company header, and where each starts told to the page around it', async () => {
  const { until } = await kit();
  await draw('/?t=NFLX&embed=1&theme=dark&head=0');
  await until(() => document.querySelector('[data-embed="ready"]') !== null, 'the sections');
  expect(document.querySelector('[data-company-header]')).toBeNull();
  expect(document.querySelectorAll('[data-card^="section."]').length).toBe(5);
  const tops = of('fundamentals:sections').map((p) => (p as [{ tops: Record<string, number> }])[0].tops);
  expect(Object.keys(tops[tops.length - 1]!).sort()).toEqual(['balance', 'cash', 'dividends', 'income', 'pershare']);
});

test('standalone (no frame around it) posts no wheel message', async () => {
  const { until } = await kit();
  await draw('/?t=NFLX&embed=1');
  await until(() => document.querySelector('[data-embed="ready"]') !== null, 'the sections');
  window.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
  await new Promise((r) => setTimeout(r, 50));
  expect(posted.some(([m]) => String((m as { type?: string }).type).startsWith('fundamentals:wheel'))).toBe(false);
});

// the switches drawn by the page around the frame (app/embed-switches.ts): the listener needs a frame, so window.parent
// is a stub that records what the page posts
async function inFrame(run: (stub: object) => Promise<void>): Promise<void> {
  const stub = { postMessage: (m: unknown, o: string) => posted.push([m, o]) };
  const real = Object.getOwnPropertyDescriptor(window, 'parent');
  Object.defineProperty(window, 'parent', { value: stub, configurable: true });
  try {
    await run(stub);
  } finally {
    if (real) Object.defineProperty(window, 'parent', real);
    else delete (window as { parent?: unknown }).parent;
  }
}
type Sw = { ticker: string; period: string; view: string; hosted: boolean; labels: { period: string }; periods: { id: string; label: string; off: string | null }[]; views: { id: string }[] };
const lastSwitches = () => (of('fundamentals:switches').at(-1) as [Sw, string])[0];
async function say(stub: object, data: unknown, origin = 'http://127.0.0.1:1234'): Promise<void> {
  const { act } = await import('react');
  await act(async () => { window.dispatchEvent(new MessageEvent('message', { data, origin, source: stub as never })); });
}

test('a host draws the switches: the frame tells the state, hides its own row when claimed, takes clicks', async () => {
  const { until } = await kit();
  await inFrame(async (stub) => {
    await draw('/?t=NFLX&embed=1');
    await until(() => document.querySelectorAll('[data-card] h2').length > 0, 'the sections');
    const first = of('fundamentals:switches');
    expect(first.length).toBe(1);
    expect(first[0]![1]).toBe('*');
    expect(lastSwitches()).toMatchObject({ ticker: 'NFLX', period: 'Y', view: 'C', hosted: false });
    expect(lastSwitches().periods.map((p) => p.id)).toEqual(['Y', 'Q', 'TTM']);
    expect(lastSwitches().views.map((v) => v.id)).toEqual(['C', 'T']);
    expect(document.querySelector('[data-switches]')).not.toBeNull();

    await say(stub, { type: 'fundamentals:host', ticker: 'NFLX', switches: 'host' });
    expect(document.querySelector('[data-switches]')).toBeNull();
    expect(lastSwitches().hosted).toBe(true);

    await say(stub, { type: 'fundamentals:set', ticker: 'NFLX', view: 'T' });
    expect(lastSwitches().view).toBe('T');
    expect(lastSwitches().periods.find((p) => p.id === 'TTM')!.off).toBe('Only for the charts: the table has its own TTM column');
    expect(JSON.parse(localStorage.getItem('fundamentals.embed')!)).toEqual({ period: 'Y', view: 'T' });

    const count = of('fundamentals:switches').length;
    await say(stub, { type: 'fundamentals:set', ticker: 'NFLX', period: 'TTM' });
    expect(of('fundamentals:switches').length).toBe(count);
    expect(JSON.parse(localStorage.getItem('fundamentals.embed')!)).toEqual({ period: 'Y', view: 'T' });

    await say(stub, { type: 'fundamentals:host', ticker: 'NFLX', switches: 'own' });
    expect(document.querySelector('[data-switches]')).not.toBeNull();
    expect(lastSwitches().hosted).toBe(false);
  });
});

test('words from another origin or another source change nothing', async () => {
  const { until } = await kit();
  await inFrame(async (stub) => {
    await draw('/?t=NFLX&embed=1');
    await until(() => document.querySelectorAll('[data-card] h2').length > 0, 'the sections');
    await say(stub, { type: 'fundamentals:host', ticker: 'NFLX', switches: 'host' }, 'https://evil.example');
    await say({}, { type: 'fundamentals:host', ticker: 'NFLX', switches: 'host' });
    expect(document.querySelector('[data-switches]')).not.toBeNull();
    expect(lastSwitches().hosted).toBe(false);
  });
});

test('the switches say their words in the language of the address', async () => {
  const { until } = await kit();
  await inFrame(async () => {
    await draw('/?t=NFLX&embed=1&lang=ru');
    await until(() => document.querySelectorAll('[data-card] h2').length > 0, 'the sections');
    expect(lastSwitches().labels.period).toBe('Период');
    expect(lastSwitches().periods[0]!.label).toBe('Годовые');
  });
});
