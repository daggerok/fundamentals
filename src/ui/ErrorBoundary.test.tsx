/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// A dashboard that throws shows the error with Reset and Full instead of a blank page, and another company, period or
// view (another resetKey) draws it again
// copied from accounts src/viewer/ui/ErrorBoundary.test.tsx, pattern error-handling
import * as React from 'react';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterAll(() => GlobalRegistrator.unregister());

test('a throwing child renders the fallback with both resets; a new resetKey draws the child again', async () => {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { ErrorBoundary } = await import('./ErrorBoundary');
  let broken = true;
  function Screen() {
    if (broken) throw new Error('bad row');
    return <p data-screen>fine</p>;
  }
  const quiet = console.error;
  console.error = () => { /* React and the boundary log the expected error */ };
  try {
    document.body.innerHTML = '<div id="root"></div>';
    const root = createRoot(document.getElementById('root')!);
    // onFail tells the App the notice stands in place of the dashboard (the status line says no company is on screen)
    const fails: boolean[] = [];
    const onFail = (f: boolean) => fails.push(f);
    await act(async () => root.render(<ErrorBoundary resetKey="AAPL|Y|T" onFail={onFail}><Screen /></ErrorBoundary>));
    expect(fails).toEqual([true]);
    const fallback = document.querySelector('[data-error-boundary]');
    expect(fallback?.textContent).toContain('bad row');
    expect(fallback?.closest('[role="alert"]')).not.toBeNull();
    expect(document.querySelector('[data-resets]')).not.toBeNull();
    expect(document.querySelector('[data-reset="view"]')).not.toBeNull();
    expect(document.querySelector('[data-full-reset-switch]')).not.toBeNull();
    expect(document.querySelector('[data-screen]')).toBeNull();
    broken = false;
    await act(async () => root.render(<ErrorBoundary resetKey="AAPL|Y|T" onFail={onFail}><Screen /></ErrorBoundary>));
    expect(document.querySelector('[data-error-boundary]')).not.toBeNull();
    await act(async () => root.render(<ErrorBoundary resetKey="AAPL|Q|T" onFail={onFail}><Screen /></ErrorBoundary>));
    expect(document.querySelector('[data-error-boundary]')).toBeNull();
    expect(document.querySelector('[data-screen]')?.textContent).toBe('fine');
    expect(fails).toEqual([true, false]);
    // another key that throws ends failed (the boundary may clear and catch once more on the way), and a notice taken off
    // the page with its boundary is gone too
    broken = true;
    await act(async () => root.render(<ErrorBoundary resetKey="AAPL|I|T" onFail={onFail}><Screen /></ErrorBoundary>));
    expect(fails[fails.length - 1]).toBe(true);
    await act(async () => root.render(<p />));
    expect(fails[fails.length - 1]).toBe(false);
    await act(async () => root.unmount());
  } finally {
    console.error = quiet;
  }
});
