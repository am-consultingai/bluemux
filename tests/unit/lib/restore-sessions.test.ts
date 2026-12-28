import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IClaudeResume, ITab } from '@/types/terminal';

const h = vi.hoisted(() => ({
  home: '',
  tabs: [] as unknown[],
  sessions: new Set<string>(),
  created: [] as [string, string][],
  sent: [] as [string, string][],
  claudePanes: new Set<string>(),
  running: new Set<string>(),
  stuck: new Set<string>(),
  failing: '',
  live: new Map<string, string>(),
  mode: 'ask',
  writes: [] as string[],
}));
const byName = (name: string) => (h.tabs as ITab[]).find((tab) => tab.sessionName === name)!;

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/sync-server', () => ({ broadcastSync: () => {} }));
vi.mock('@/lib/config-store', () => ({ getConfig: async () => ({ restoreSessions: h.mode }) }));
vi.mock('@/lib/workspace-store', () => ({ getWorkspaces: async () => ({ workspaces: [{ id: 'ws', name: 'Work', directories: [] }] }) }));
vi.mock('@/lib/layout-store', () => ({
  readLayoutFile: async () => ({ root: {} }),
  resolveLayoutFile: () => '',
  collectPanes: () => [{ id: 'pane', tabs: structuredClone(h.tabs) }],
  markClaudeResumeWaiting: async (name: string) => { byName(name).claudeResume!.isWaiting = true; },
  updateTabClaudeResume: async (name: string, next: IClaudeResume) => { h.writes.push(`save ${name}`); byName(name).claudeResume = next; },
  forgetWaitingClaude: async (name: string) => { h.writes.push(`forget ${name}`); delete byName(name).claudeResume; },
  addTabToPane: async (_w: string, _p: string, name: string, cwd: string) => {
    const tab = { id: 'new', sessionName: 'pt-new', name, order: 9, cwd };
    h.tabs.push(tab);
    h.sessions.add('pt-new');
    return structuredClone(tab);
  },
}));
vi.mock('@/lib/tmux', () => ({
  hasSession: async (name: string) => h.sessions.has(name),
  createSession: async (name: string, _c: number, _r: number, cwd: string) => {
    if (name === h.failing) throw new Error('tmux');
    h.sessions.add(name);
    h.created.push([name, cwd]);
  },
  getSessionPanePid: async (name: string) => (h.claudePanes.has(name) ? 1 : null),
}));
vi.mock('@/lib/auto-resume', () => ({
  sendResumeKeys: async ({ tabId, tmuxSession, sessionId }: { tabId: string; tmuxSession: string; sessionId: string }) => {
    h.sent.push([tmuxSession, sessionId]);
    if (!h.stuck.has(tmuxSession)) h.live.set(tabId, sessionId);
    return true;
  },
}));
vi.mock('@/lib/status-manager', () => ({ getStatusManager: () => ({
  expectResume: () => {},
  registerTab: () => {},
  hasAgentStarted: (tabId: string) => h.live.has(tabId),
  getLiveAgent: (tabId: string) => (h.live.has(tabId) ? { sessionId: h.live.get(tabId) } : null),
}) }));
vi.mock('@/lib/providers/claude', () => ({ claudeProvider: { id: 'claude', preflight: async () => ({ installed: true }) } }));
vi.mock('@/lib/providers/claude/live-sessions', () => ({ findRunningSessionIds: async () => h.running }));
vi.mock('@/lib/providers/claude/session-detection', () => ({
  isClaudeRunning: async () => true,
  toClaudeProjectName: (cwd: string) => cwd.replace(/[^a-zA-Z0-9]/g, '-'),
}));

// Reading files takes real time, also while the timers are fake
const realSetTimeout = setTimeout;

let restore: typeof import('@/lib/restore-sessions');

const folder = (name: string) => {
  const dir = path.join(h.home, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};
const project = (cwd: string) => path.join(h.home, '.claude/projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'));
const transcript = (sessionId: string, cwd: string, text = `about ${sessionId}`) => {
  fs.mkdirSync(project(cwd), { recursive: true });
  fs.writeFileSync(path.join(project(cwd), `${sessionId}.jsonl`), `${JSON.stringify({ type: 'user', cwd, message: { content: text } })}\n`);
};
const add = (id: string, resume: Partial<IClaudeResume> = {}, hasTranscript = true) => {
  const cwd = folder(id);
  h.tabs.push({ id, sessionName: `pt-${id}`, name: `Tab ${id}`, order: 0, claudeResume: { sessionId: `s-${id}`, cwd, isWaiting: true, ...resume } });
  if (hasTranscript) transcript(resume.sessionId ?? `s-${id}`, cwd);
  return cwd;
};
const items = async () => (await restore.getRestoreState()).items;
const resumeOf = (id: string) => (h.tabs as ITab[]).find((tab) => tab.id === id)?.claudeResume;
const soon = (check: () => unknown) => vi.waitFor(check, 5000);
const isIdle = () => (globalThis as unknown as { __ptRestoreStore: { claims: Map<string, string> } }).__ptRestoreStore.claims.size === 0;

beforeEach(async () => {
  Object.assign(h, {
    home: fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-restore-')), tabs: [], sessions: new Set(), created: [], sent: [],
    claudePanes: new Set(), running: new Set(), stuck: new Set(), failing: '', live: new Map(), mode: 'ask', writes: [],
  });
  vi.stubEnv('HOME', h.home);
  delete (globalThis as { __ptRestoreStore?: unknown }).__ptRestoreStore;
  vi.resetModules();
  restore = await import('@/lib/restore-sessions');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  fs.rmSync(h.home, { recursive: true, force: true });
});

describe('the list', () => {
  it('has what waits, with its last prompt, and nothing that runs or was never used', async () => {
    const cwd = add('a');
    add('used', { isWaiting: false });
    h.sessions.add('pt-used');
    add('empty', {}, false);
    expect(await items()).toEqual([expect.objectContaining({ tabId: 'a', workspaceName: 'Work', tabName: 'Tab a', cwd, lastPrompt: 'about s-a' })]);
  });

  it('has a conversation whose terminal is gone, even if nothing marked it', async () => {
    add('a', { isWaiting: false });
    expect(await items()).toHaveLength(1);
  });

  it('finds the folder whose project holds the transcript', async () => {
    const real = folder('real');
    add('a', {}, false);
    transcript('s-a', real);
    expect(await items()).toEqual([expect.objectContaining({ cwd: real })]);
  });

  it.each([
    ['its folder is gone', 'folder-missing', (cwd: string) => fs.rmSync(cwd, { recursive: true })],
    ['it runs outside bluemux', 'running', () => h.running.add('s-a')],
    ['Claude asks something in the tab', 'running', () => { h.sessions.add('pt-a'); h.claudePanes.add('pt-a'); }],
  ])('says why when %s', async (_, blockedBy, change) => {
    change(add('a'));
    expect(await items()).toEqual([expect.objectContaining({ blockedBy })]);
  });

  it('has a conversation once, and nothing when switched off', async () => {
    add('a');
    add('b', { sessionId: 's-a' });
    expect(await items()).toHaveLength(1);
    h.mode = 'off';
    expect(await items()).toEqual([]);
  });
});

describe('restoring', () => {
  it('starts it in its folder, once, however often it is asked for', async () => {
    const cwd = add('a');
    restore.restoreTabs(['a']);
    restore.restoreTabs(['a']);
    await soon(() => expect(resumeOf('a')).toEqual({ sessionId: 's-a', cwd }));
    expect(h.created).toEqual([['pt-a', cwd]]);
    expect(h.sent).toEqual([['pt-a', 's-a']]);
    expect(await items()).toEqual([]);
  });

  it('leaves a terminal alone that the user opened, and saves the new tab before the old one is cleared', async () => {
    add('a');
    h.sessions.add('pt-a');
    restore.restoreTabs(['a']);
    await soon(() => expect(h.writes).toHaveLength(3));
    expect(resumeOf('new')).not.toHaveProperty('isWaiting');
    expect(h.sent).toEqual([['pt-new', 's-a']]);
    expect(h.writes.slice(0, 2)).toEqual(['save pt-new', 'forget pt-a']);
  });

  it('opens no second Claude while the first one asks something', async () => {
    add('a');
    h.sessions.add('pt-a');
    h.claudePanes.add('pt-a');
    restore.restoreTabs(['a']);
    await soon(async () => expect(await items()).toEqual([expect.objectContaining({ blockedBy: 'running' })]));
    expect(h.sent).toEqual([]);
    // Or it would go on in the next test
    await soon(() => expect(isIdle()).toBe(true));
  });

  it('starts a conversation once that two tabs hold', async () => {
    add('a');
    add('b', { sessionId: 's-a' });
    h.stuck.add('pt-a');
    restore.restoreTabs(['a']);
    await soon(() => expect(h.sent).toHaveLength(1));
    expect(await items()).toEqual([]);
    restore.restoreTabs(['b']);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(h.sent).toEqual([['pt-a', 's-a']]);
  });

  it('does not stop at a failure', async () => {
    add('a');
    add('b');
    h.failing = 'pt-a';
    restore.restoreTabs(['a', 'b']);
    await soon(() => expect(h.sent).toEqual([['pt-b', 's-b']]));
    expect(resumeOf('a')).toMatchObject({ isWaiting: true });
  });

  it('waits for an old Claude that is still ending', async () => {
    add('a');
    h.running.add('s-a');
    restore.restoreTabs(['a']);
    setTimeout(() => h.running.clear(), 300);
    await soon(() => expect(h.sent).toHaveLength(1));
  });

  it('starts each of 20 tabs once, three at a time, with the first three stuck', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const ids = Array.from({ length: 20 }, (_, i) => `t${i}`);
    for (const id of ids) add(id);
    for (const id of ids.slice(0, 3)) h.stuck.add(`pt-${id}`);
    restore.restoreTabs(ids);
    const pass = async (ms: number) => {
      for (let passed = 0; passed < ms; passed += 500) {
        await vi.advanceTimersByTimeAsync(500);
        await new Promise((resolve) => realSetTimeout(resolve, 3));
      }
    };
    await pass(10_000);
    expect(h.sent).toHaveLength(3);
    restore.restoreTabs(ids);
    await pass(20_000);
    await vi.waitFor(() => expect(h.sent).toHaveLength(20));
    expect(new Set(h.sent.map(([name]) => name)).size).toBe(20);
    await pass(60_000);
    expect(resumeOf('t0')).toMatchObject({ isWaiting: true });
    expect(resumeOf('t5')).not.toHaveProperty('isWaiting');
    expect((await restore.getRestoreState()).isAnswered).toBe(false);
  });
});

describe('after a start', () => {
  it('marks what lost its terminal, and leaves the others', async () => {
    add('a', { isWaiting: false });
    add('b', { isWaiting: false });
    h.sessions.add('pt-b');
    await restore.findLostTerminals();
    expect([resumeOf('a')?.isWaiting, resumeOf('b')?.isWaiting]).toEqual([true, false]);
  });

  it.each([['ask', 0], ['off', 0], ['all', 1]])('with the setting "%s" it restores %i', async (mode, count) => {
    add('a');
    h.mode = mode;
    await restore.restoreAfterStart();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(h.sent).toHaveLength(count);
  });

  it('asks again after an answer', async () => {
    restore.setAnswered(true);
    expect((await restore.getRestoreState()).isAnswered).toBe(true);
    await restore.restoreAfterStart();
    expect((await restore.getRestoreState()).isAnswered).toBe(false);
  });

  it('forgets a conversation in every tab that waits for it', async () => {
    add('a');
    add('b', { sessionId: 's-a' });
    await restore.forgetTabs(['a']);
    expect([resumeOf('a'), resumeOf('b')]).toEqual([undefined, undefined]);
  });

  it('forgets only what waits', async () => {
    add('a');
    add('b', { isWaiting: false });
    h.sessions.add('pt-b');
    await restore.forgetTabs(['a', 'b']);
    expect([resumeOf('a'), resumeOf('b')?.sessionId]).toEqual([undefined, 's-b']);
  });
});
