/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The ⤢ window: wide is the full screen view, text (the Guide) keeps its reading width (owner 2026-12-05 in accounts);
// shape of accounts src/viewer/ui/Zoom.test.tsx
import * as React from 'react';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

// no animations here: the window opens at once (Zoom's path for a browser without Element.animate); put back afterwards
let animate: unknown;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const proto = Element.prototype as unknown as { animate?: unknown };
  animate = proto.animate;
  proto.animate = undefined;
});
afterAll(() => {
  (Element.prototype as unknown as { animate?: unknown }).animate = animate;
  GlobalRegistrator.unregister();
});

test('the wide window is the full screen view, the text window keeps its reading width (owner 2026-12-05)', async () => {
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { Zoom } = await import('./Zoom');
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root')!);
  const overlay = () => document.querySelector<HTMLElement>('[data-chart-zoom]')!;
  const panel = () => overlay().querySelector<HTMLElement>('.card')!;
  await act(async () => root.render(<Zoom open title="Revenue" onClose={() => undefined}><p>chart</p></Zoom>));
  expect(overlay().className.split(' ')).toContain('p-4');
  expect(overlay().className.split(' ')).toContain('lg:p-6');
  expect(panel().className.split(' ')).toContain('h-full');
  expect(panel().className.split(' ')).toContain('w-full');
  expect(panel().className).not.toContain('max-w-');
  // the Guide is the same full screen window; its head stays in view while the text scrolls under it
  await act(async () => root.render(<Zoom open title="Guide" sticky onClose={() => undefined}><p>text</p></Zoom>));
  expect(panel().className.split(' ')).toContain('h-full');
  expect(panel().className).not.toContain('max-w-');
  expect(panel().querySelector('h2')!.parentElement!.className.split(' ')).toContain('sticky');
  await act(async () => root.unmount());
});
