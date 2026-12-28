import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ITab } from '@/types/terminal';

const h = vi.hoisted(() => ({ tabs: [] as unknown[], sessions: new Set<string>(), created: [] as [string, string | undefined][], sent: [] as [string, string][], installed: true, commands: [] as string[], failing: '', waiting: [] as string[] }));

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/workspace-store', () => ({ getWorkspaces: async () => ({ workspaces: [{ id: 'ws', directories: ['/ws'] }] }) }));
vi.mock('@/lib/layout-store', () => ({ readLayoutFile: async () => ({ root: {} }), resolveLayoutFile: () => '', collectAllTabs: () => h.tabs, markClaudeResumeWaiting: async (name: string) => { h.waiting.push(name); } }));
vi.mock('@/lib/status-manager', () => ({ getStatusManager: () => ({ markAgentLaunch: () => {} }) }));
vi.mock('@/lib/process-utils', () => ({ getChildPids: async () => [], getProcessArgs: async () => null }));
vi.mock('@/lib/tmux', () => ({
  hasSession: async (name: string) => h.sessions.has(name),
  createSession: async (name: string, _c: number, _r: number, cwd?: string) => { if (name === h.failing) throw new Error('tmux'); h.sessions.add(name); h.created.push([name, cwd]); },
  getPaneCurrentCommand: async () => h.commands.shift() ?? 'bash',
  getSessionPanePid: async () => null,
  sendKeysSeparated: async (name: string, command: string) => { h.sent.push([name, command]); },
  resolveExistingDir: async (dir: string) => (dir === '/gone' ? '/home' : dir),
}));
vi.mock('@/lib/providers/claude', () => ({ claudeProvider: { id: 'claude', preflight: async () => ({ installed: h.installed }), buildResumeCommand: async (id: string) => `claude --resume ${id}` } }));
vi.mock('@/lib/providers', () => ({
  getProviderByPanelType: (type: string) => (type === 'codex-cli'
    ? { id: 'codex', preflight: async () => ({ installed: true }), readSessionId: (tab: ITab) => tab.agentState?.sessionId, buildResumeCommand: async (id: string) => `codex resume ${id}` }
    : null),
  getProviderByProcessName: () => null,
}));

const { autoResumeOnStartup } = await import('@/lib/auto-resume');
const tab = (id: string, extra: Partial<ITab>) => ({ id, sessionName: `pt-${id}`, name: '', order: 0, ...extra });
const resume = (sessionId: string, cwd: string | null) => ({ panelType: 'terminal' as const, claudeResume: { sessionId, cwd } });

beforeEach(() => {
  Object.assign(h, { tabs: [], sessions: new Set(), created: [], sent: [], installed: true, commands: [], failing: '', waiting: [] });
});

describe('autoResumeOnStartup', () => {
  it('reopens each conversation in its own folder after a reboot, before returning', async () => {
    h.tabs = [tab('a', resume('1', '/a')), tab('b', resume('2', null)), tab('c', { panelType: 'terminal' })];
    expect(await autoResumeOnStartup()).toEqual(['a', 'b']);
    expect(h.created).toEqual([['pt-a', '/a'], ['pt-b', '/ws']]);
    await vi.waitFor(() => expect(h.sent).toEqual([['pt-a', 'claude --resume 1'], ['pt-b', 'claude --resume 2']]));
  });

  it('waits for a slow shell, and one failure does not stop the others', async () => {
    h.tabs = [tab('a', resume('1', '/a')), tab('b', resume('2', '/b'))];
    h.failing = 'pt-a';
    h.commands = ['node', 'git', 'git'];
    await autoResumeOnStartup();
    await vi.waitFor(() => expect(h.sent).toContainEqual(['pt-b', 'claude --resume 2']), 4000);
  });

  it('keeps every conversation without a terminal, but reopens only those bluemux started', async () => {
    h.tabs = [
      tab('a', { claudeResume: { sessionId: '1', cwd: '/a', isAutomatic: false } }),
      tab('b', { claudeResume: { sessionId: '2', cwd: '/b', isAutomatic: true } }),
    ];
    expect(await autoResumeOnStartup()).toEqual(['b']);
    expect(h.waiting).toEqual(['pt-a', 'pt-b']);
    expect(h.created).toEqual([['pt-b', '/b']]);
  });

  it('types nothing into a terminal that still exists', async () => {
    h.tabs = [tab('a', resume('1', '/a'))];
    h.sessions.add('pt-a');
    expect(await autoResumeOnStartup()).toEqual([]);
    expect(h.waiting).toEqual([]);
  });

  it.each([
    ['its folder is gone', resume('1', '/gone')],
    ['it only has leftovers of a Claude tab', { panelType: 'terminal' as const, claudeSessionId: '1' }],
    ['Codex was typed in it', { panelType: 'terminal' as const, agentState: { providerId: 'codex', sessionId: '1', jsonlPath: null, summary: null } }],
  ])('leaves a terminal tab alone when %s', async (_, extra) => {
    h.tabs = [tab('a', extra)];
    expect(await autoResumeOnStartup()).toEqual([]);
    expect(h.created).toEqual([]);
  });

  it('resumes Codex tabs as before, also in an existing session', async () => {
    h.tabs = [tab('a', { panelType: 'codex-cli', agentState: { providerId: 'codex', sessionId: '1', jsonlPath: null, summary: null } })];
    h.sessions.add('pt-a');
    expect(await autoResumeOnStartup()).toEqual(['a']);
    await vi.waitFor(() => expect(h.sent).toEqual([['pt-a', 'codex resume 1']]));
  });

  it('does nothing when Claude is not installed', async () => {
    h.installed = false;
    h.tabs = [tab('a', resume('1', '/a'))];
    expect(await autoResumeOnStartup()).toEqual([]);
  });
});
