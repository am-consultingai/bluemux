import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ITab } from '@/types/terminal';

const h = vi.hoisted(() => ({ tabs: [] as unknown[], sessions: new Set<string>(), created: [] as [string, string | undefined][], sent: [] as [string, string][], commands: [] as string[], failing: '' }));

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/workspace-store', () => ({ getWorkspaces: async () => ({ workspaces: [{ id: 'ws', directories: ['/ws'] }] }) }));
vi.mock('@/lib/layout-store', () => ({ readLayoutFile: async () => ({ root: {} }), resolveLayoutFile: () => '', collectAllTabs: () => h.tabs }));
vi.mock('@/lib/status-manager', () => ({ getStatusManager: () => ({ markAgentLaunch: () => {} }) }));
vi.mock('@/lib/process-utils', () => ({ getChildPids: async () => [], getProcessArgs: async () => null }));
vi.mock('@/lib/tmux', () => ({
  hasSession: async (name: string) => h.sessions.has(name),
  createSession: async (name: string, _c: number, _r: number, cwd?: string) => { if (name === h.failing) throw new Error('tmux'); h.sessions.add(name); h.created.push([name, cwd]); },
  getPaneCurrentCommand: async () => h.commands.shift() ?? 'bash',
  getSessionPanePid: async () => null,
  sendKeysSeparated: async (name: string, command: string) => { h.sent.push([name, command]); },
}));
vi.mock('@/lib/providers', () => ({
  getProviderByPanelType: (type: string) => (type === 'codex-cli'
    ? { id: 'codex', preflight: async () => ({ installed: true }), readSessionId: (tab: ITab) => tab.agentState?.sessionId, buildResumeCommand: async (id: string) => `codex resume ${id}` }
    : null),
  getProviderByProcessName: () => null,
}));

const { autoResumeOnStartup } = await import('@/lib/auto-resume');
const tab = (id: string, extra: Partial<ITab>) => ({ id, sessionName: `pt-${id}`, name: '', order: 0, ...extra });

beforeEach(() => {
  Object.assign(h, { tabs: [], sessions: new Set(), created: [], sent: [], commands: [], failing: '' });
});

describe('autoResumeOnStartup', () => {
  const codex = (id: string, sessionId: string) => tab(id, { panelType: 'codex-cli', agentState: { providerId: 'codex', sessionId, jsonlPath: null, summary: null } });

  it('resumes Codex tabs, also in an existing session', async () => {
    h.tabs = [codex('a', '1'), codex('b', '2')];
    h.sessions.add('pt-a');
    await autoResumeOnStartup();
    expect(h.created).toEqual([['pt-b', undefined]]);
    await vi.waitFor(() => expect(h.sent).toEqual([['pt-a', 'codex resume 1'], ['pt-b', 'codex resume 2']]));
  });

  it('waits for a slow shell, and one failure does not stop the others', async () => {
    h.tabs = [codex('a', '1'), codex('b', '2')];
    h.failing = 'pt-a';
    h.commands = ['node', 'git', 'git'];
    await autoResumeOnStartup();
    await vi.waitFor(() => expect(h.sent).toContainEqual(['pt-b', 'codex resume 2']), 4000);
  });

  it('leaves terminal tabs to the question', async () => {
    h.tabs = [tab('a', { panelType: 'terminal', claudeResume: { sessionId: '1', cwd: '/a' } })];
    await autoResumeOnStartup();
    expect(h.created).toEqual([]);
  });
});
