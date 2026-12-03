/// <reference types="bun" />
/// <reference types="node" />
/// <reference lib="esnext" />
// copied from accounts src/build/csp.test.ts, pattern theme-toggle
import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cspFor, inlineScriptHashes, withCsp } from './csp';

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const part = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(name + ' '))!;

test('the inline theme script is allowed by its hash, module scripts by self, nothing else inline or eval', () => {
  const body = html.match(/<script id="theme-boot">([\s\S]*?)<\/script>/)![1]!;
  const hash = `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;
  expect(inlineScriptHashes(html)).toEqual([hash]);
  expect(part(cspFor(html), 'script-src')).toBe(`script-src 'self' ${hash}`);
  expect(cspFor(html)).not.toContain("'unsafe-eval'");
});

test('LIVE mode may reach the local proxies and any https proxy the visitor types', () => {
  const connect = part(cspFor(html), 'connect-src');
  expect(connect).toContain('http://localhost:*');
  expect(connect).toContain('http://127.0.0.1:*');
  expect(connect).toContain('https:');
});

test('the meta goes right after the charset', () => {
  const out = withCsp(html);
  expect(out.indexOf('Content-Security-Policy')).toBeGreaterThan(out.indexOf('charset'));
  expect(out.indexOf('Content-Security-Policy')).toBeLessThan(out.indexOf('<title>'));
});

test('a page without the charset meta fails the build instead of shipping without a policy', () => {
  expect(() => withCsp('<html><head><title>x</title></head></html>')).toThrow('CSP');
  expect(withCsp("<meta charset='UTF-8'><title>x</title>")).toContain('Content-Security-Policy');
});

test('Inter comes from Google Fonts like accounts: its stylesheet and font hosts are allowed, nothing else', () => {
  expect(part(cspFor(html), 'style-src')).toBe("style-src 'self' 'unsafe-inline' https://fonts.googleapis.com");
  expect(part(cspFor(html), 'font-src')).toBe("font-src 'self' data: https://fonts.gstatic.com");
  expect(html).toContain('https://fonts.googleapis.com/css2?family=Inter');
});

test('the Stocks window of the company header may load the Stocks app in its frame, nothing else', () => {
  expect(part(cspFor(html), 'frame-src')).toBe("frame-src 'self' https://daggerok.github.io/Stocks/");
});
