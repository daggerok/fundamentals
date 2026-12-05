/// <reference types="bun" />
/// <reference lib="esnext" />
// ui/viewTransition.ts: the change happens at once without the API or with reduced motion; with the API the class that
// names the moving parts sits on <html> only while the transition runs
import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { withTransition } from './viewTransition';

beforeAll(() => GlobalRegistrator.register());
afterAll(() => GlobalRegistrator.unregister());
/** the API as the test sets it: only what ui/viewTransition.ts calls */
const api = () => document as unknown as { startViewTransition?: (update: () => void) => { finished: Promise<void> } };

afterEach(() => {
  delete api().startViewTransition;
  document.documentElement.className = '';
});

test('no View Transitions API: the update runs at once and no class is left', () => {
  let ran = 0;
  withTransition('vt-compare', () => { ran++; });
  expect(ran).toBe(1);
  expect(document.documentElement.classList.contains('vt-compare')).toBe(false);
});

test('with the API: the class is on <html> while it runs and gone when it finishes', async () => {
  let finish!: () => void;
  const finished = new Promise<void>((r) => { finish = r; });
  let ran = 0;
  let classDuring = false;
  api().startViewTransition = (update: () => void) => {
    classDuring = document.documentElement.classList.contains('vt-compare');
    update();
    return { finished };
  };
  withTransition('vt-compare', () => { ran++; });
  expect(ran).toBe(1);
  expect(classDuring).toBe(true);
  finish();
  await finished;
  await Promise.resolve();
  expect(document.documentElement.classList.contains('vt-compare')).toBe(false);
});

test('reduced motion: no transition even with the API', () => {
  const was = window.matchMedia;
  window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  let called = false;
  api().startViewTransition = () => { called = true; return { finished: Promise.resolve() }; };
  let ran = 0;
  withTransition('vt-compare', () => { ran++; });
  window.matchMedia = was;
  expect(called).toBe(false);
  expect(ran).toBe(1);
});
