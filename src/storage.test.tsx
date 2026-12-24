/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// The app's keys in the browser (UI review U28) drawn on happy-dom: the earlier sec-* choices are moved once when the
// page starts, the last company comes back from the cache (IndexedDB in a browser, memory here), the facts never go to
// localStorage, nothing but the choices is written on start, and Reset sits in the head of Settings
import { afterAll, afterEach, beforeAll, expect, test } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { join } from 'node:path';

const log = console.log;
beforeAll(() => {
  GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  console.log = () => {};
});
afterAll(async () => {
  (await import('./app/cache')).setCacheBackend();
  console.log = log;
  GlobalRegistrator.unregister();
});

const kit = () => import('./render-app');
let unmount: (() => Promise<void>) | null = null;
afterEach(async () => {
  await unmount?.();
  unmount = null;
  (await kit()).removeAppKeys();
});
const sectionTitles = () => Array.from(document.querySelectorAll('[data-card^="section."] h2')).map((h) => h.textContent);

test('main.tsx moves the earlier keys before any other module reads its settings: a page that kept sec-lang=ru starts in Russian', () => {
  // a fresh Bun with its own module registry and window loads main.tsx the way the page does (no #root: nothing drawn);
  // the language store reads its key when its module loads, so it is Russian only if the move ran before that
  const script = `
    import { GlobalRegistrator } from '@happy-dom/global-registrator';
    GlobalRegistrator.register({ url: 'http://127.0.0.1:1234/' });
    localStorage.setItem('sec-lang', 'ru');
    await import(${JSON.stringify(join(__dirname, 'main.tsx'))});
    const { lang } = await import(${JSON.stringify(join(__dirname, 'app', 'i18n'))});
    console.log(JSON.stringify({ lang: lang.get(), moved: localStorage.getItem('fundamentals.lang'), old: localStorage.getItem('sec-lang') }));
  `;
  const run = Bun.spawnSync([process.execPath, '-e', script], { cwd: join(__dirname, '..'), stdout: 'pipe', stderr: 'pipe' });
  const out = run.stdout.toString().trim().split('\n').pop() ?? '';
  expect(run.exitCode).toBe(0);
  expect(JSON.parse(out)).toEqual({ lang: 'ru', moved: 'ru', old: null });
}, 20000);

// bun test keeps one module registry for all files, so main.tsx (and its migrate-boot) may be loaded already: the move
// runs here as migrate-boot runs it, then the App is drawn on the moved keys
test('the earlier sec-* choices are moved once on start: language, theme, palette, ticker and proxy URLs; the facts cache is dropped', async () => {
  const { appKeys, byLabel, press, renderApp, stubFetch, until } = await kit();
  stubFetch();
  localStorage.setItem('sec-dash-prefs', JSON.stringify({ ticker: 'JPM', mode: 'Y', view: 'T', dark: false, colorTheme: 'options-desk', scaleSlider: 50, dataSource: 'cache', preferUsd: false }));
  localStorage.setItem('sec-dash-cache', JSON.stringify({ company: { ticker: 'JPM' }, facts: {} }));
  localStorage.setItem('sec-lang', 'ru');
  localStorage.setItem('sec-proxy-data', 'https://data.example.test/proxy');
  localStorage.setItem('other-app.setting', 'kept');
  (await import('./app/migrate')).migrateEarlierKeys(localStorage);
  unmount = (await renderApp()).unmount;
  expect(appKeys().sort()).toEqual(['fundamentals-palette', 'fundamentals-theme', 'fundamentals.lang', 'fundamentals.prefs', 'fundamentals.proxy-data']);
  expect(localStorage.getItem('other-app.setting')).toBe('kept');
  localStorage.removeItem('other-app.setting');
  // drawn with the moved choices: Russian, light, Indigo Desk, JPM in the field
  expect(document.documentElement.lang).toBe('ru');
  expect(document.documentElement.classList.contains('dark')).toBe(false);
  // the palette is painted by the boot script of index.html (theme-inline.test.ts) and Settings; here its key
  expect(localStorage.getItem('fundamentals-palette')).toBe('indigo');
  expect((document.querySelector('input[type="text"]') as HTMLInputElement).value).toBe('JPM');
  // the load button speaks Russian now
  const load = () => byLabel('Загрузить данные компании');
  await until(() => !!load() && !load()!.hasAttribute('disabled'), 'the ticker list');
  await press(load());
  await until(() => sectionTitles().length > 0, 'the sections of JPM');
  expect(sectionTitles()[0]).toContain('Отчёт о прибылях и убытках');
});

test('nothing but the choices is written on start: theme, palette, language and proxy URLs wait for a pick', async () => {
  const { appKeys, renderApp, stubFetch } = await kit();
  stubFetch();
  unmount = (await renderApp()).unmount;
  expect(appKeys()).toEqual(['fundamentals.prefs']);
});

test('the last company comes back from the cache on the next start, without a click; the facts stay out of localStorage', async () => {
  const cache = await import('./app/cache');
  const memory = cache.memoryCache();
  cache.setCacheBackend(memory);
  const { loadSaved, renderApp, savePrefs, settle, stubFetch, until } = await kit();
  stubFetch();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  await settle();
  expect(JSON.parse(memory.m.get('last') || 'null')?.company?.ticker).toBe('AAPL');
  expect(Object.values(localStorage).every((v) => String(v).length < 1000)).toBe(true);
  await unmount();
  const calls = stubFetch();
  unmount = (await renderApp()).unmount;
  await until(() => sectionTitles().length === 4, 'the restored sections');
  // the published file is asked once after the copy is on screen
  await until(() => calls.filter((u) => u.endsWith('/AAPL.json')).length === 1, 'the published file');
  cache.setCacheBackend();
});

test('the published file replaces an older saved copy on the next start, also from a link to the same company', async () => {
  const cache = await import('./app/cache');
  const memory = cache.memoryCache();
  cache.setCacheBackend(memory);
  const { loadSaved, renderApp, savePrefs, settle, stubFetch, until } = await kit();
  stubFetch();
  savePrefs({ ticker: 'AAPL', dataSource: 'cache', view: 'T', mode: 'Y' });
  unmount = (await renderApp()).unmount;
  await loadSaved();
  await settle();
  await unmount();
  const saved = JSON.parse(memory.m.get('last')!);
  const published = saved.company.updated;
  saved.company.updated = '2000-01-01T00:00:00.000Z';
  memory.m.set('last', JSON.stringify(saved));
  stubFetch();
  unmount = (await renderApp({ url: '/?t=AAPL' })).unmount;
  await until(() => memory.m.get('last')!.includes(`"updated":${JSON.stringify(published)}`), 'the published copy saved', 20000);
  cache.setCacheBackend();
}, 40000);

test('Reset and its Full switch sit in the head of Settings', async () => {
  const { press, renderApp, stubFetch } = await kit();
  stubFetch();
  unmount = (await renderApp()).unmount;
  await press(document.querySelector('[aria-controls="settings-wrap"]'));
  const resets = document.querySelector('#settings-wrap .panel-head [data-resets]');
  expect(resets).not.toBeNull();
  expect(resets!.getAttribute('data-reset-kind')).toBe('view');
  await press(resets!.querySelector('[data-full-reset-switch]'));
  expect(resets!.getAttribute('data-reset-kind')).toBe('full');
});
