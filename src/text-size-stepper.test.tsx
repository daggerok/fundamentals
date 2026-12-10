/// <reference types="bun" />
/// <reference lib="esnext" />
// The text size steps on the navbar (owner 2026-12-10): A+ and A- move --scale on <html>, the arrow goes back to 100%
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

beforeAll(() => { GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' }); });
afterAll(() => GlobalRegistrator.unregister());

test('the navbar text size: A+ steps --scale on <html>, the arrow goes back to 100%', async () => {
  const React = await import('react');
  const { createRoot } = await import('react-dom/client');
  const { DEFAULT_SCALE, SCALE_STEPS, setTextScale, stepScale, textScale } = await import('./app/prefs');
  const { TextSizeStepper } = await import('./ui/TextSizeStepper');
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const store = { getItem: () => null, setItem: () => undefined };
  setTextScale(DEFAULT_SCALE, store);
  const box = document.createElement('div');
  document.body.appendChild(box);
  const root = createRoot(box);
  await React.act(async () => root.render(React.createElement(TextSizeStepper)));
  const btn = (name: string) => box.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
  await React.act(async () => btn('Larger text').click());
  expect(textScale.get()).toBe(stepScale(DEFAULT_SCALE, 1));
  expect(document.documentElement.style.getPropertyValue('--scale')).toBe(String(stepScale(DEFAULT_SCALE, 1)));
  expect(box.querySelector('[data-text-size]')!.textContent).toContain('%');
  const slider = box.querySelector<HTMLInputElement>('[data-text-slider]')!;
  expect(Number(slider.value)).toBe(SCALE_STEPS.indexOf(stepScale(DEFAULT_SCALE, 1)));
  await React.act(async () => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(slider, '0'); slider.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(textScale.get()).toBe(SCALE_STEPS[0]);
  await React.act(async () => btn('Text size back to 100%').click());
  expect(textScale.get()).toBe(DEFAULT_SCALE);
  expect(btn('Text size back to 100%').disabled).toBe(true);
  await React.act(async () => root.unmount());
});
