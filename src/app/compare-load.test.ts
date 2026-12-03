/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { CompareLoadError, loadCompareCompany, manifestTickers, type CompareDeps, type CompareLoaded } from './compare-load';

const facts = { facts: { 'us-gaap': { Revenues: { units: { USD: [{ val: 1, end: '2025-12-31', fy: 2025, fp: 'FY', form: '10-K', filed: '2026-02-01' }] } } } } };
const file = (sym: string): CompareLoaded => ({ facts, company: { ticker: sym, title: `${sym} Inc.`, cik: '0000000001', source: 'cache' } });
const deps = (over: Partial<CompareDeps> = {}): CompareDeps & { asked: string[] } => {
  const asked: string[] = [];
  return {
    asked,
    dataSource: 'cache',
    probeLocal: false,
    shown: null,
    tickers: { 0: { ticker: 'MSFT', title: 'Microsoft', cik_str: 789019 } },
    loadStatic: async (sym) => { asked.push(`static ${sym}`); return sym === 'MSFT' ? file(sym) : null; },
    loadLive: async (cik) => { asked.push(`live ${cik}`); return { entityName: 'MICROSOFT CORP', ...facts }; },
    ...over,
  };
};
const kind = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return e instanceof CompareLoadError ? e.kind : String(e); } };

test('the company on screen is compared as it is, without a load', async () => {
  const d = deps({ shown: file('AAPL') });
  expect((await loadCompareCompany('AAPL', d)).company.ticker).toBe('AAPL');
  expect(d.asked).toEqual([]);
});

test('CACHE: the published file; a miss on a hosted page is not-cached and asks no proxy', async () => {
  const d = deps();
  expect((await loadCompareCompany('MSFT', d)).company.title).toBe('MSFT Inc.');
  expect(await kind(loadCompareCompany('NVDA', d))).toBe('not-cached');
  expect(d.asked).toEqual(['static MSFT', 'static NVDA']);
});

test('CACHE on a local host: a miss goes to the proxy by the CIK of the ticker list', async () => {
  const d = deps({ probeLocal: true, loadStatic: async () => null });
  const got = await loadCompareCompany('MSFT', d);
  expect(got.company).toMatchObject({ ticker: 'MSFT', title: 'Microsoft', cik: '0000789019', source: 'live' });
  expect(await kind(loadCompareCompany('ZZZZ', d))).toBe('not-cached');
});

test('LIVE: the proxy by the CIK; an unknown ticker, a stopped proxy and empty facts say so', async () => {
  const d = deps({ dataSource: 'live' });
  expect((await loadCompareCompany('MSFT', d)).company.cik).toBe('0000789019');
  expect(d.asked).toEqual(['live 0000789019']);
  expect(await kind(loadCompareCompany('ZZZZ', d))).toBe('unknown-ticker');
  expect(await kind(loadCompareCompany('MSFT', deps({ dataSource: 'live', loadLive: async () => { throw new TypeError('Failed to fetch'); } })))).toBe('proxy-down');
  expect(await kind(loadCompareCompany('MSFT', deps({ dataSource: 'live', loadLive: async () => ({ facts: {} }) })))).toBe('empty');
});

test('the published cache as a ticker list for the Add field', () => {
  expect(manifestTickers(['AAPL', 'MSFT'], { AAPL: 'Apple Inc.' })).toEqual({ 0: { ticker: 'AAPL', title: 'Apple Inc.', cik_str: 0 }, 1: { ticker: 'MSFT', title: 'MSFT', cik_str: 0 } });
});
