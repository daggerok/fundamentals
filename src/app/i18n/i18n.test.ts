/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// copied from accounts src/viewer/app/i18n/i18n.test.ts, pattern i18n-en-ru (plurals cut; plus the recommended checks of
// the pattern: a literal in every t(), no dashes)
import { expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lang, t } from '.';
import { THEME_MODES, themeTitle } from '../../shared/theme';
import { RU } from './ru';

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  if (p === __dirname) return []; // this folder explains t() in comments
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) ? [p] : [];
});
const SRC = join(__dirname, '..', '..');
// t('...'), t("...") and t(`...`) with a plain literal as the first argument
const KEYS = /\bt\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
const unescape = (s: string) => s.replace(/\\(['"`\\])/g, '$1');

test('every t() text in src has a Russian line, and no key is built at run time', () => {
  const missing: string[] = [];
  const dynamic: string[] = [];
  files(SRC).forEach((f) => {
    const src = readFileSync(f, 'utf8');
    let m: RegExpExecArray | null;
    KEYS.lastIndex = 0;
    while ((m = KEYS.exec(src))) {
      const key = unescape(m[2]!);
      if (m[1] === '`' && key.includes('${')) { dynamic.push(`${f}: ${key}`); continue; }
      if (!(key in RU)) missing.push(`${f.slice(SRC.length + 1)}: ${key}`);
    }
  });
  expect(dynamic).toEqual([]);
  expect(missing).toEqual([]);
});

test('t() always gets a literal: t(name) would escape the scan above', () => {
  const bad: string[] = [];
  files(SRC).forEach((f) => {
    const src = readFileSync(f, 'utf8');
    Array.from(src.matchAll(/\bt\(\s*([A-Za-z_$][\w$.]*)\s*[,)]/g)).forEach((m) => bad.push(`${f.slice(SRC.length + 1)}: t(${m[1]})`));
  });
  expect(bad).toEqual([]);
});

test('placeholders are filled in both languages; a missing Russian line falls back to English', () => {
  RU['{sym} in {n}'] = '{sym} в {n}';
  lang.set('en');
  expect(t('{sym} in {n}', { sym: 'AAPL', n: 3 })).toBe('AAPL in 3');
  lang.set('ru');
  expect(t('{sym} in {n}', { sym: 'AAPL', n: 3 })).toBe('AAPL в 3');
  expect(t('no such line')).toBe('no such line');
  lang.set('en');
  delete RU['{sym} in {n}'];
});

test('the theme button titles of shared/theme have Russian lines', () => {
  const titles = THEME_MODES.flatMap((m) => [themeTitle(m, true), themeTitle(m, false)]);
  expect(titles.filter((s) => !(s in RU))).toEqual([]);
});

test('Russian lines keep the placeholders of their English text', () => {
  const ph = (s: string) => Array.from(new Set(s.match(/\{\w+\}/g) ?? [])).sort().join(',');
  const wrong = Object.keys(RU).filter((k) => ph(k) !== ph(RU[k]!));
  expect(wrong).toEqual([]);
});

// pattern i18n-en-ru, Russian style rules: informal «ты» everywhere, never «вы» and «ты» in one app. The pronouns and the
// polite imperatives of the verbs a UI uses; a word list, not an "-ите" ending rule, which would hit «сайте» or «кредите»
const FORMAL = new RegExp(
  '(^|[^а-яё])(вы|вас|вам|вами|ваш[а-яё]*|' +
    '(введ|нажм|подожд|запуст|повтор|откро|закро|выбер|укаж|провер|сохран|обнов|перезагруз|скопиру|встав|удал|добав|установ|войд|зайд|использу|попробу|убед|отмет|включ|выключ|загруз|смотр|посмотр)(ите|йте|ьте))(?![а-яё])',
  'i',
);

test('Russian lines speak in the informal form («ты»), never «вы»', () => {
  expect(Object.values(RU).filter((s) => FORMAL.test(s.toLowerCase()))).toEqual([]);
  // the check itself: it catches the polite forms and lets the informal ones and look-alike nouns through
  ['Введите тикер', 'Нажмите: тёмная', 'Подождите минуту', 'Ваша палитра', 'вы входите сами'].forEach((s) => expect(FORMAL.test(s.toLowerCase())).toBe(true));
  ['Введи тикер', 'Нажми: тёмная', 'Подожди минуту и повтори', 'на сайте', 'Выручка', 'Выкл'].forEach((s) => expect(FORMAL.test(s.toLowerCase())).toBe(false));
});

test('no em or en dash in either language', () => {
  const all = Object.keys(RU).concat(Object.values(RU));
  expect(all.filter((s) => /[–—]/.test(s))).toEqual([]);
});
