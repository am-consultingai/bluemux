import { describe, expect, it } from 'vitest';
import { getSignedInUrl, hasProxyHeader, isFromThisComputer, isMarkedLocal, isPageRequest, setLocalToken } from '@/lib/local-sign-in';

const request = (over: { remoteAddress?: string; headers?: Record<string, string | undefined> } = {}) =>
  isFromThisComputer({ remoteAddress: '127.0.0.1', ...over, headers: { host: 'localhost:28022', ...over.headers } }, 28022);

describe('this computer', () => {
  it.each(['127.0.0.1', '127.0.0.53', '::1', '::ffff:127.0.0.1'])('connects from %s', (remoteAddress) => {
    expect(request({ remoteAddress })).toBe(true);
  });

  it.each(['192.168.1.4', '100.64.0.1', '::ffff:10.0.0.1', '1270.0.0.1', '127.0.0.1.evil', '', undefined])('does not connect from %s', (remoteAddress) => {
    expect(request({ remoteAddress })).toBe(false);
  });

  it.each(['LOCALHOST:28022', '127.0.0.1:28022', '[::1]:28022'])('is called %s', (host) => {
    expect(request({ headers: { host } })).toBe(true);
  });

  it.each(['localhost', 'localhost:80', 'localhost:3000', 'localhost.:28022', 'localhost.evil.com:28022', 'evil.com:28022', '192.168.1.4:28022', 'a@localhost:28022', 'localhost:28022:28022', ' localhost:28022', '', undefined])('is not called %s', (host) => {
    expect(request({ headers: { host } })).toBe(false);
  });

  it('needs no port in the address when ours is 80', () => {
    const at = (host: string, port: number) => isFromThisComputer({ remoteAddress: '::1', headers: { host } }, port);
    expect([at('localhost', 80), at('localhost', 28022), at('localhost:28022', 80)]).toEqual([true, false, false]);
  });

  it.each(['forwarded', 'via', 'x-real-ip', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'tailscale-user-login', 'cf-connecting-ip', 'ngrok-trace-id'])('does not send %s', (name) => {
    expect(request({ headers: { [name]: '' } })).toBe(false);
    expect(hasProxyHeader({ [name]: 'x' })).toBe(true);
  });
});

it.each([
  ['GET', '/', { 'sec-fetch-dest': 'document' }, true],
  ['GET', '/stats?x=1', { accept: 'text/html,*/*' }, true],
  ['POST', '/', { 'sec-fetch-dest': 'document' }, false],
  ['GET', '/', { 'sec-fetch-dest': 'iframe' }, false],
  ['GET', '/', { 'sec-fetch-dest': 'empty', accept: 'text/html' }, false],
  ['GET', '/', { accept: '*/*' }, false],
  ['GET', '/api/config', { 'sec-fetch-dest': 'document' }, false],
  ['GET', '//api/config', { 'sec-fetch-dest': 'document' }, false],
  ['GET', '/_next/static/x.js', { 'sec-fetch-dest': 'document' }, false],
  ['GET', '/apiary', { 'sec-fetch-dest': 'document' }, true],
] as const)('%s %s %o is a page: %s', (method, url, headers, expected) => {
  expect(isPageRequest(method, url, headers)).toBe(expected);
});

it.each([
  ['/', '/?signed-in=1'],
  ['/stats?period=7d', '/stats?period=7d&signed-in=1'],
  ['/login', '/?signed-in=1'],
  ['/de/login', '/?signed-in=1'],
  ['//evil.com/x', '/evil.com/x?signed-in=1'],
  ['/\\evil.com', '/evil.com?signed-in=1'],
  ['https://evil.com/', '/?signed-in=1'],
  ['/.//evil.com', '/evil.com?signed-in=1'],
  ['/x/..//evil.com', '/evil.com?signed-in=1'],
  ['/?signed-in=1', null],
  ['/login?signed-in=1', null],
])('goes from %s to %s', (url, expected) => {
  const target = getSignedInUrl(url);
  expect(target).toBe(expected);
  if (target) expect(new URL(target, 'http://localhost:28022').host).toBe('localhost:28022');
});

it('believes only its own mark', () => {
  delete (globalThis as { __ptLocalToken?: string }).__ptLocalToken;
  expect(isMarkedLocal({ 'x-pmux-local': undefined })).toBe(false);
  setLocalToken('secret');
  expect([isMarkedLocal({ 'x-pmux-local': 'secret' }), isMarkedLocal({ 'x-pmux-local': 'other' }), isMarkedLocal({})]).toEqual([true, false, false]);
  delete (globalThis as { __ptLocalToken?: string }).__ptLocalToken;
});
