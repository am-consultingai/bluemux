import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/sync-server', () => ({ broadcastSync: () => {} }));
vi.mock('@/lib/tmux', async (original) => ({ ...(await original<object>()), createSession: async () => {} }));

let home: string;
let names: typeof import('@/lib/one-name');
let store: typeof import('@/lib/workspace-store');

const read = (file: string) => JSON.parse(fs.readFileSync(path.join(home, '.bluemux', file), 'utf-8'));
const layout = (id: string) => read(`workspaces/${id}/layout.json`);
const setOneName = (isOn: boolean) => fs.writeFileSync(path.join(home, '.bluemux/config.json'), JSON.stringify({ syncTabNames: isOn }));

beforeEach(async () => {
  home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-name-')));
  fs.mkdirSync(path.join(home, '.bluemux'));
  fs.mkdirSync(path.join(home, 'shop'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  for (const key of ['__ptLayoutContentCache', '__bluemuxWorkspacesContentCache']) delete (globalThis as Record<string, unknown>)[key];
  vi.resetModules();
  store = await import('@/lib/workspace-store');
  names = await import('@/lib/one-name');
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

const create = (name?: string, isTabNamedAlike = true) => store.createWorkspace(path.join(home, 'shop'), name, { isTabNamedAlike });
const tabNames = (id: string) => layout(id).root.tabs.map((tab: { name: string }) => tab.name);
const nameOf = async (id: string) => (await store.getWorkspaceById(id))?.name;

it('gives a new workspace and its tab one name', async () => {
  const own = await create('My shop');
  expect([own.name, tabNames(own.id)]).toEqual(['My shop', ['My shop']]);
  const byFolder = await create('');
  expect([byFolder.name, tabNames(byFolder.id)]).toEqual(['shop', ['shop']]);
  expect(tabNames((await create('x', false)).id)).toEqual(['']);
});

it('passes a new name on in both directions', async () => {
  const { id } = await create('a');
  expect(await names.passNameToTab(id, 'b')).toBe(layout(id).root.tabs[0].id);
  expect(tabNames(id)).toEqual(['b']);
  await names.passNameToWorkspaceOf(layout(id).root.tabs[0].sessionName, 'c');
  expect(await nameOf(id)).toBe('c');
  await names.passNameToWorkspace(id, '');
  expect(await nameOf(id)).toBe('c');
});

it('leaves a workspace with several tabs, and one with the setting off, alone', async () => {
  const { id } = await create('a');
  setOneName(false);
  expect(await names.passNameToTab(id, 'b')).toBe(null);
  await names.passNameToWorkspace(id, 'b');
  setOneName(true);
  const { addTabToPane } = await import('@/lib/layout-store');
  await addTabToPane(id, layout(id).root.id, 'second');
  expect(await names.passNameToTab(id, 'b')).toBe(null);
  await names.passNameToWorkspace(id, 'b');
  expect([await nameOf(id), tabNames(id)]).toEqual(['a', ['a', 'second']]);
});
