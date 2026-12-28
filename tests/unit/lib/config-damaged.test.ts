import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/sync-server', () => ({ broadcastSync: () => {} }));

let home: string;
let store: typeof import('@/lib/config-store');
let credentials: typeof import('@/lib/auth-credentials');
const file = () => path.join(home, '.bluemux', 'config.json');

beforeEach(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-config-'));
  fs.mkdirSync(path.join(home, '.bluemux'));
  vi.stubEnv('HOME', home);
  vi.stubEnv('INIT_PASSWORD', '');
  // Or a file with the same content isn't written again
  delete (globalThis as { __ptConfigContentCache?: string }).__ptConfigContentCache;
  vi.resetModules();
  store = await import('@/lib/config-store');
  credentials = await import('@/lib/auth-credentials');
});

afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(home, { recursive: true, force: true });
});

it.each(['', '{"authPassword": "scry', 'null', '"text"'])('a damaged file (%j) stops the start and never opens the setup', async (content) => {
  fs.writeFileSync(file(), content);
  expect(await store.needsSetup()).toBe(false);
  await expect(store.initConfigStore()).rejects.toThrow(file());
  await expect(store.updateConfig({ locale: 'de' })).rejects.toThrow(store.ConfigUnreadableError);
  expect(fs.readFileSync(file(), 'utf-8')).toBe(content);
});

it('without a file the setup is open, and it is done with a password or without', async () => {
  expect(await store.needsSetup()).toBe(true);
  await store.initConfigStore();
  expect(await store.needsSetup()).toBe(true);
  await store.updateConfig({ signIn: 'none-here', authSecret: 'secret' });
  expect(await store.needsSetup()).toBe(false);
  expect(await credentials.initAuthCredentials()).toEqual({ secret: 'secret', init: false });
});

it('makes a secret if somebody removed it', async () => {
  await store.updateConfig({ signIn: 'none-here' });
  const result = await credentials.initAuthCredentials();
  expect(result?.secret).toHaveLength(64);
  expect((await store.readConfig())?.authSecret).toBe(result?.secret);
});

it('INIT_PASSWORD is a way back in without opening the setup', async () => {
  await store.updateConfig({ signIn: 'none-here', authSecret: 'secret' });
  vi.stubEnv('INIT_PASSWORD', 'way-back');
  const result = await credentials.initAuthCredentials();
  expect(result?.init).toBe(false);
  expect(await store.verifyPassword('way-back', result?.password ?? '')).toBe(true);
});
