/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { defaultDataSource, isGitHubPagesHost } from './source';

const at = (hostname: string, pathname = '/') => ({ hostname, pathname });

test('the published site reads the cache, a local dev server asks SEC through the proxies', () => {
  expect(defaultDataSource(at('daggerok.github.io', '/fundamentals/'))).toBe('cache');
  expect(defaultDataSource(at('localhost'))).toBe('live');
  expect(defaultDataSource(at('127.0.0.1'))).toBe('live');
  expect(defaultDataSource(at('0.0.0.0'))).toBe('live');
  expect(defaultDataSource(at('mac.local'))).toBe('live');
  // any other host is a hosted copy, and a local page under /fundamentals is a Pages build served locally
  expect(isGitHubPagesHost(at('example.com'))).toBe(true);
  expect(isGitHubPagesHost(at('localhost', '/fundamentals/'))).toBe(true);
});
