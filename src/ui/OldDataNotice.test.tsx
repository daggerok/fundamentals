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

test('the notice names the date of an old newest period and is nothing for a fresh one', async () => {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { OldDataNotice } = await import('./OldDataNotice');
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')!);
  const now = new Date('2026-07-02T00:00:00Z');
  const draw = (newest: string) => act(async () => { root.render(<OldDataNotice newest={newest} lang="en" now={now} />); });
  await draw('2022-12-31');
  expect(document.querySelector('[data-old-data]')?.textContent).toContain('ended 2022-12-31');
  await draw('2025-12-31');
  expect(document.querySelector('[data-old-data]')).toBeNull();
  await act(async () => { root.unmount(); });
});
