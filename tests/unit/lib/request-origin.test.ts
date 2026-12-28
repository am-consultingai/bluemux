import { describe, expect, it, vi } from 'vitest';

const warn = vi.hoisted(() => vi.fn());
vi.mock('@/lib/logger', () => ({ createLogger: () => ({ warn }) }));
const { isOwnAddress, isSameOrigin, logRefusedOrigin } = await import('@/lib/request-origin');

describe('isSameOrigin', () => {
  it.each<[string, string | undefined, string | undefined, string | undefined, boolean]>([
    ['our page', 'http://localhost:28022', 'localhost:28022', undefined, true],
    ['another local port', 'http://localhost:3000', 'localhost:28022', undefined, false],
    ['another site', 'https://evil.com', 'localhost:28022', undefined, false],
    ['a name that starts alike', 'http://localhost.evil.com:28022', 'localhost:28022', undefined, false],
    ['localhost and 127.0.0.1', 'http://127.0.0.1:28022', 'localhost:28022', undefined, false],
    ['no page at all', undefined, 'localhost:28022', undefined, true],
    ['a sandboxed page', 'null', 'localhost:28022', undefined, false],
    ['an app or extension', 'chrome-extension://abc', 'abc', undefined, false],
    ['nonsense', 'http://', 'localhost:28022', undefined, false],
    ['no host', 'http://localhost:28022', undefined, undefined, false],
    ['https on its default port', 'https://mux.ts.net', 'mux.ts.net:443', undefined, true],
    ['http on its default port', 'http://mux', 'mux:80', undefined, true],
    ['http to the https port', 'http://mux', 'mux:443', undefined, false],
    ['nginx with $host', 'https://mux.example.com:8443', 'mux.example.com', undefined, true],
    ['nginx without a Host line', 'https://mux.example.com', '127.0.0.1:28022', undefined, false],
    ['a proxy that says the host', 'https://mux.example.com', '127.0.0.1:28022', 'mux.example.com', true],
    ['two proxies', 'https://mux.example.com', '127.0.0.1:28022', 'mux.example.com, inner:80', true],
    ['the second of two proxies', 'https://inner', '127.0.0.1:28022', 'mux.example.com, inner', false],
    ['IPv6', 'http://[::1]:28022', '[::1]:28022', undefined, true],
    ['IPv6, another port', 'http://[::1]:3000', '[::1]:28022', undefined, false],
    ['upper case and a final dot', 'http://localhost:28022', 'LOCALHOST.:28022', undefined, true],
  ])('%s', (_, origin, host, forwardedHost, expected) => {
    expect(isSameOrigin({ origin, host, forwardedHost })).toBe(expected);
  });
});

it.each([
  ['localhost:28022', true], ['192.168.1.5:28022', true], ['[fd7a::1]:28022', true], ['pc.tail1.ts.net', true],
  ['evil.com:28022', false], ['ts.net.evil.com', false], ['1.2.3.4.evil.com', false], [undefined, false],
])('first setup at %s: %s', (host, expected) => {
  expect(isOwnAddress(host)).toBe(expected);
});

it('logs each refused pair once, and not without end', () => {
  const refused = (port: number) => logRefusedOrigin({ origin: `http://x:${port}`, host: 'y', forwardedHost: null });
  refused(1);
  refused(1);
  expect(warn).toHaveBeenCalledOnce();
  expect(warn.mock.calls[0][0]).toContain('$http_host');
  for (let port = 2; port < 300; port++) refused(port);
  expect(warn.mock.calls.length).toBeLessThanOrEqual(100);
});
