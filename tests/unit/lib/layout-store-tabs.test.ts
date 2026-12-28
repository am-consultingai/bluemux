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

  it('ends the waiting when the conversation runs again', async () => {
    save(tab({ sessionId: 's', cwd: '/w' }));
    await store.markClaudeResumeWaiting(NAME);
    expect(tabs()[0].claudeResume.isWaiting).toBe(true);
    await store.updateTabClaudeResume(NAME, { sessionId: 's', cwd: '/w' });
    expect(tabs()[0].claudeResume).toEqual({ sessionId: 's', cwd: '/w' });
  });
});

it('forgets a waiting conversation only while it is that one and waits', async () => {
  const kept = [{ sessionId: 's', cwd: '/w' }, { sessionId: 'other', cwd: '/w', isWaiting: true }];
  for (const claudeResume of kept) {
    save({ id: 'tab-1', sessionName: NAME, claudeResume });
    await store.forgetWaitingClaude(NAME, 's');
    expect(tabs()[0].claudeResume).toEqual(claudeResume);
  }
  save({ id: 'tab-1', sessionName: NAME, claudeResume: { sessionId: 's', cwd: '/w', isWaiting: true } });
  await store.forgetWaitingClaude(NAME, 's');
  expect(tabs()[0].claudeResume).toBeUndefined();
});

it('keeps a conversation waiting when its terminal has to be created again', async () => {
  vi.spyOn(await import('@/lib/tmux'), 'hasSession').mockResolvedValue(false);
  vi.spyOn(await import('@/lib/tmux'), 'createSession').mockResolvedValue();
  save({ id: 'tab-1', sessionName: NAME, cwd: home, claudeResume: { sessionId: 's', cwd: home } });
  expect(await store.restartTabSession('ws-1', 'pane-1', 'tab-1')).toBe(true);
  expect(tabs()[0].claudeResume).toEqual({ sessionId: 's', cwd: home, isWaiting: true });
});

it('saves a conversation resumed from the session list from the moment it is asked for', async () => {
  vi.doMock('@/lib/status-manager', () => ({ getStatusManager: () => ({ expectResume: () => {} }) }));
  const { saveResumeTarget } = await import('@/lib/resume-target');
  const { claudeProvider } = await import('@/lib/providers/claude');
  const tab = { id: 'tab-1', sessionName: NAME, name: '', order: 0, cwd: '/w' };
  save(tab);
  await saveResumeTarget(tab, claudeProvider, 's');
  expect(tabs()[0].claudeResume).toEqual({ sessionId: 's', cwd: '/w' });
});

describe('followClaudeName', () => {
  const follow = async (tab: object, claude: Parameters<typeof store.followClaudeName>[1]) => {
    save({ id: 'tab-1', sessionName: NAME, ...tab });
    await store.followClaudeName(NAME, claude);
    const { name, nameFrom } = tabs()[0];
    return [name, nameFrom];
  };

  it.each([
    ['a tab without a name', { name: '' }, { name: 'fix', isNew: false }, ['fix', 's']],
    ['a tab the user named', { name: 'mine' }, { name: 'fix', isNew: false }, ['mine', undefined]],
    ['a tab the user named, on /rename', { name: 'mine' }, { name: 'fix', isNew: true }, ['fix', 's']],
    ['a tab named by an older conversation', { name: 'old', nameFrom: 'o' }, { name: 'fix', isNew: false }, ['fix', 's']],
    ['the same, for a conversation without a name', { name: 'old', nameFrom: 'o' }, { name: null, isNew: false }, ['', undefined]],
    ['a tab the user named, for one without a name', { name: 'mine' }, { name: null, isNew: false }, ['mine', undefined]],
    ['a tab named by it before it was renamed elsewhere', { name: 'old', nameFrom: 's' }, { name: 'fix', isNew: false }, ['fix', 's']],
    ['its own name again', { name: 'fix', nameFrom: 's' }, { name: 'fix', isNew: false }, ['fix', 's']],
    ['the name the user already gave the tab', { name: 'fix' }, { name: 'fix', isNew: true }, ['fix', undefined]],
  ])('%s', async (_, tab, claude, expected) => {
    expect(await follow(tab, { sessionId: 's', ...claude })).toEqual(expected);
  });

  it('is the user\'s name again once they rename the tab', async () => {
    save({ id: 'tab-1', sessionName: NAME, name: 'fix', nameFrom: 's' });
    await store.patchTab('ws-1', 'pane-1', 'tab-1', { name: 'mine' });
    expect(tabs()[0]).toMatchObject({ name: 'mine' });
    expect(tabs()[0]).not.toHaveProperty('nameFrom');
  });
});
