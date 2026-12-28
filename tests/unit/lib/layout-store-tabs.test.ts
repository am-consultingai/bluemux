import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/sync-server', () => ({ broadcastSync: () => {} }));
vi.mock('@/lib/workspace-store', () => ({ updateWorkspaceDirectories: async () => {} }));

const NAME = 'pt-ws-1-pane-1-tab-1';
let home: string;
let store: typeof import('@/lib/layout-store');

const file = () => path.join(home, '.bluemux/workspaces/ws-1/layout.json');
const tabs = () => JSON.parse(fs.readFileSync(file(), 'utf-8')).root.tabs;
const save = (...list: object[]) => {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify({ root: { type: 'pane', id: 'pane-1', tabs: list, activeTabId: null }, activePaneId: 'pane-1' }));
};

beforeEach(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-layout-'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  delete (globalThis as { __ptLayoutContentCache?: unknown }).__ptLayoutContentCache;
  vi.resetModules();
  store = await import('@/lib/layout-store');
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('saveTabFolders', () => {
  it('changes only folders, of tabs that still exist, in one write', async () => {
    save({ id: 'a', name: 'renamed meanwhile', cwd: '/old' }, { id: 'b', cwd: '/b' });
    const rename = vi.spyOn((await import('fs/promises')).default, 'rename');
    await store.saveTabFolders('ws-1', new Map([['a', '/new'], ['b', '/b2'], ['closed', '/x']]));
    expect(tabs()).toEqual([{ id: 'a', name: 'renamed meanwhile', cwd: '/new' }, { id: 'b', cwd: '/b2' }]);
    await store.saveTabFolders('ws-1', new Map([['a', '/new']]));
    expect(rename).toHaveBeenCalledOnce();
  });
});

describe('updateTabClaudeResume', () => {
  const tab = (claudeResume?: object) => ({ id: 'tab-1', sessionName: NAME, claudeResume });
  const update = async (current: object | undefined, next: Parameters<typeof store.updateTabClaudeResume>[1]) => {
    save(tab(current));
    await store.updateTabClaudeResume(NAME, next);
    return tabs()[0].claudeResume;
  };

  it('keeps the first folder of a conversation, but not of another one', async () => {
    expect(await update({ sessionId: 's', cwd: '/first' }, { sessionId: 's', cwd: '/later' })).toMatchObject({ cwd: '/first' });
    expect(await update({ sessionId: 's', cwd: '/first' }, { sessionId: 't', cwd: '/later' })).toMatchObject({ cwd: '/later' });
  });

  it.each([
    [undefined, undefined, false],
    [{}, undefined, true],
    [{ isAutomatic: false }, undefined, false],
    [{ isAutomatic: false }, true, true],
    [{ isAutomatic: true }, false, false],
  ])('saved %o, told %s → automatic: %s', async (saved, isAutomatic, expected) => {
    const current = saved && { sessionId: 's', cwd: '/w', ...saved };
    expect(await update(current, { sessionId: 's', cwd: '/w', isAutomatic })).toSatisfy((resume: { isAutomatic?: boolean }) => (resume.isAutomatic !== false) === expected);
  });

  it('ends the waiting when the conversation runs again', async () => {
    save(tab({ sessionId: 's', cwd: '/w', isAutomatic: true }));
    await store.markClaudeResumeWaiting(NAME);
    expect(tabs()[0].claudeResume.isWaiting).toBe(true);
    await store.updateTabClaudeResume(NAME, { sessionId: 's', cwd: '/w' });
    expect(tabs()[0].claudeResume).toEqual({ sessionId: 's', cwd: '/w', isAutomatic: true });
  });
});

it('reopens a conversation resumed from bluemux by itself, from the moment it is asked for', async () => {
  vi.doMock('@/lib/status-manager', () => ({ getStatusManager: () => ({ expectResume: () => {} }) }));
  const { saveResumeTarget } = await import('@/lib/resume-target');
  const { claudeProvider } = await import('@/lib/providers/claude');
  const tab = { id: 'tab-1', sessionName: NAME, name: '', order: 0, cwd: '/w' };
  save(tab);
  await saveResumeTarget(tab, claudeProvider, 's');
  expect(tabs()[0].claudeResume).toEqual({ sessionId: 's', cwd: '/w', isAutomatic: true });
});
