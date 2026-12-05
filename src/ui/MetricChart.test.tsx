/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
import * as React from 'react';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterAll(() => GlobalRegistrator.unregister());

const color = { line: '#16a34a', fill: 'rgba(22,163,74,0.2)', ink: '#166534' };
const year = (y: number) => ({ label: `FY${y}`, value: y - 2000, periodKey: `${y}-12-31|FY` });

async function draw(years: number[], ttm = false) {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { MetricChart } = await import('./MetricChart');
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')!);
  await act(async () => {
    root.render(<MetricChart data={years.map(year)} color={color} unit="usd" label="Revenue" width={600} ttm={ttm} />);
  });
  return { root, act };
}

test('a line breaks where a period is missing: one polyline per run, none across the gap', async () => {
  const { root, act } = await draw([2007, 2008, 2009, 2010, 2016, 2017, 2018]);
  const runs = document.querySelectorAll('svg polyline[data-run]');
  expect(Array.from(runs).map((r) => r.getAttribute('data-run'))).toEqual(['0', '4']);
  expect(runs[0]!.getAttribute('points')!.split(' ').length).toBe(4);
  expect(runs[1]!.getAttribute('points')!.split(' ').length).toBe(3);
  expect(document.querySelectorAll('svg polygon').length).toBe(2);
  expect(document.querySelectorAll('svg circle').length).toBe(7);
  await act(async () => root.unmount());
});

test('a line without a gap is one polyline', async () => {
  const { root, act } = await draw([2007, 2008, 2009, 2010, 2011]);
  expect(document.querySelectorAll('svg polyline[data-run]').length).toBe(1);
  expect(document.querySelectorAll('svg polygon').length).toBe(1);
  await act(async () => root.unmount());
});

test('a lone point has a dot and no line, also in TTM', async () => {
  const { root, act } = await draw([2005, 2006, 2007, 2012, 2016, 2017, 2018], false);
  expect(document.querySelectorAll('svg polyline[data-run]').length).toBe(2);
  expect(document.querySelectorAll('svg circle').length).toBe(7);
  await act(async () => root.unmount());
  const ttm = await draw([2005, 2006, 2007, 2012, 2016, 2017, 2018], true);
  expect(document.querySelectorAll('svg path[data-ttm-line]').length).toBe(2);
  expect(document.querySelectorAll('svg circle[data-lone]').length).toBe(1);
  await ttm.act(async () => ttm.root.unmount());
});
