/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
import { expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Every name this app keeps in the browser carries the app's own prefix (UI review U28; accounts, owner 2026-11-30:
// "whole our app any setting we must always do prefixing or namespacing"): localStorage and sessionStorage keys and the
// IndexedDB database. daggerok.github.io holds every app of the owner, so a bare "prefs" or "theme" would clash. The keys
// inside the IndexedDB database `fundamentals` are namespaced by the database. app/migrate.ts is the one file that names
// the earlier sec-* keys, to move them once
// copied from accounts src/build/storage-keys.test.ts, pattern namespaced browser storage
const SRC = join(__dirname, '..');
const EXEMPT = [join(SRC, 'app', 'migrate.ts')];
const files = (dir: string): string[] => readdirSync(dir).reduce<string[]>((all, f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? all.concat(files(p)) : /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !EXEMPT.includes(p) ? all.concat(p) : all;
}, []);
const OURS = /^fundamentals([.-]|$)/;

test('every browser storage name starts with the app prefix', () => {
  const bad: string[] = [];
  let seen = 0;
  files(SRC).forEach((f) => {
    const text = readFileSync(f, 'utf8');
    const rel = f.slice(SRC.length + 1);
    const names: string[] = [];
    // const SOMETHING_KEY = '...', the database name, the reset prefix, a literal given to a storage call
    // (TTM_KEY is the name of the trailing twelve months column, not a storage key)
    Array.from(text.matchAll(/\bconst ([A-Z_]*KEY|PREFIX|DB) = '([^']*)'/g)).forEach((m) => { if (m[1] !== 'TTM_KEY') names.push(m[2]!); });
    Array.from(text.matchAll(/(?:localStorage|sessionStorage)\??\.(?:getItem|setItem|removeItem)\('([^']*)'/g)).forEach((m) => names.push(m[1]!));
    seen += names.length;
    names.forEach((n) => { if (!OURS.test(n)) bad.push(`${rel}: ${n}`); });
  });
  expect(seen).toBeGreaterThan(5); // the scan finds the names at all
  expect(bad).toEqual([]);
});

test('nothing outside app/migrate.ts names an earlier sec-* key', () => {
  const left = files(SRC).filter((f) => /['"]sec-(dash|lang|proxy)/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(SRC.length + 1));
  expect(left).toEqual([]);
});
