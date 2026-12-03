/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// After `parcel build`: the Content-Security-Policy goes into dist/index.html (not into the source page, Parcel's dev
// server injects its own hot-reload scripts)
// copied from accounts src/build/postbuild.ts, pattern theme-toggle (no userscript here)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { withCsp } from './csp';

// DIST: another output folder for local checks (relative to the repo, or absolute), the same as parcel's --dist-dir
const dist = resolve(__dirname, '..', '..', process.env.DIST ?? 'dist');
const page = resolve(dist, 'index.html');
writeFileSync(page, withCsp(readFileSync(page, 'utf8')));
