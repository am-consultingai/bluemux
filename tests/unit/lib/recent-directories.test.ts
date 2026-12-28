import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/sync-server', () => ({ broadcastSync: () => {} }));
vi.mock('@/lib/tmux', () => ({ createSession: async () => {}, killSession: async () => {}, hasSession: async () => true, workspaceSessionName: () => 'pt-x' }));

let home: string;
let store: typeof import('@/lib/workspace-store');
const folder = (name: string) => {
  const dir = path.join(home, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};

beforeEach(async () => {
  home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-recent-')));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  for (const key of Object.keys(globalThis).filter((k) => k.startsWith('__pt') || k.startsWith('__bluemux'))) delete (globalThis as Record<string, unknown>)[key];
  vi.resetModules();
  store = await import('@/lib/workspace-store');
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

it('remembers the last ten folders once each, newest first, but not home', async () => {
  expect(await store.getRecentDirectories()).toEqual([]);
  await store.createWorkspace(home);
  for (let i = 0; i < 12; i++) await store.createWorkspace(folder(`f${i}`));
  await store.createWorkspace(folder('f5'));
  expect((await store.getRecentDirectories()).map((dir) => path.basename(dir))).toEqual(['f5', 'f11', 'f10', 'f9', 'f8', 'f7', 'f6', 'f4', 'f3', 'f2']);
});

it('names a workspace after its folder, except home', async () => {
  expect((await store.createWorkspace(folder('shop'))).name).toBe('shop');
  expect((await store.createWorkspace(folder('shop'), 'My shop')).name).toBe('My shop');
  expect((await store.createWorkspace(home)).name).toMatch(/\d+$/);
});
