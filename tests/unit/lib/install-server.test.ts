import { afterEach, expect, it, vi } from 'vitest';
import type { IncomingMessage } from 'http';
import type { WebSocket } from 'ws';

const h = vi.hoisted(() => ({ needsSetup: true, spawn: vi.fn(() => { throw new Error('no shell in tests'); }) }));
vi.mock('@/lib/logger', () => ({ createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }) }));
vi.mock('@/lib/config-store', () => ({ needsSetup: async () => h.needsSetup }));
vi.mock('@/lib/auth', () => ({ verifyRequestSession: async (cookie?: string) => cookie === 'valid' }));
vi.mock('node-pty', () => ({ spawn: h.spawn }));
const { handleInstallConnection } = await import('@/lib/install-server');

afterEach(() => { vi.unstubAllEnvs(); h.spawn.mockClear(); });

it.each([
  ['a new server on this computer', true, '', 'localhost:28022', undefined, true],
  ['a new server under a foreign name', true, '', 'evil.com:28022', undefined, false],
  ['INIT_PASSWORD without signing in', true, 'secret', 'localhost:28022', undefined, false],
  ['INIT_PASSWORD, signed in, under any name', true, 'secret', 'mux.example.com', 'valid', true],
  ['a finished setup without signing in', false, '', 'localhost:28022', undefined, false],
  ['a finished setup, signed in', false, '', 'mux.example.com', 'valid', true],
])('opens the setup shell: %s', async (_, needsSetup, initPassword, host, cookie, expected) => {
  h.needsSetup = needsSetup;
  vi.stubEnv('INIT_PASSWORD', initPassword);
  await handleInstallConnection({ close: vi.fn() } as unknown as WebSocket, { url: '/api/install?command=git', headers: { host, cookie } } as IncomingMessage);
  expect(h.spawn.mock.calls.length > 0).toBe(expected);
});
