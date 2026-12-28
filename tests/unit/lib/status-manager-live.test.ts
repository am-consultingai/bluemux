import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ILiveClaudeSession } from '@/lib/providers/claude/live-sessions';

type TSession = ILiveClaudeSession | null;

const h = vi.hoisted(() => ({
  emit: (_name: string, _session: unknown): void => {},
  live: null as unknown,
  tab: {} as Record<string, unknown>,
  transcript: null as string | null,
  push: [] as string[],
  history: [] as { prompt: string }[],
  agentWrites: 0,
}));

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: console.warn, error: console.error }) }));
vi.mock('@/lib/providers/claude/live-sessions', () => ({
  LiveClaudeSessions: class {
    constructor(onChange: typeof h.emit) { h.emit = onChange; }
    refresh = async () => {};
    get = () => h.live;
    stop = () => {};
  },
}));
vi.mock('@/lib/session-list', () => ({ cwdToProjectPath: (cwd: string) => cwd, findClaudeTranscript: async () => h.transcript }));
vi.mock('@/lib/workspace-store', () => ({ getWorkspaces: async () => ({ workspaces: [{ id: 'ws', name: 'ws', directories: ['/w'] }] }) }));
vi.mock('@/lib/layout-store', () => ({
  readLayoutFile: async () => ({ root: {} }),
  resolveLayoutFile: () => '',
  collectAllTabs: () => [h.tab],
  updateTabCliStatus: async (_: string, cliState: string) => { h.tab.cliState = cliState; },
  updateTabAgentSummary: async () => { h.agentWrites++; },
  updateTabAgentState: async () => { h.agentWrites++; },
  parseSessionName: () => null,
  setLayoutReconciler: () => {},
}));
vi.mock('@/lib/tmux', () => ({
  getAllPanesInfo: async () => new Map([['pt-tab', { command: 'claude', path: '/w', pid: 5 }]]),
  getListeningPorts: async () => [3000],
  getPaneTitle: async () => '✳ Fixing the login',
  getSessionCwd: async () => null,
  getSessionPanePid: async () => null,
  SAFE_SHELLS: new Set(['bash']),
}));
vi.mock('@/lib/process-utils', () => ({ getChildPids: async () => [], getProcessArgs: async () => null, getProcessCwd: async () => null, isProcessRunning: async () => false }));
vi.mock('@/lib/rate-limits-watcher', () => ({ createRateLimitsWatcher: () => ({ start: () => {}, stop: () => {} }) }));
vi.mock('@/lib/session-history', () => ({
  addSessionHistoryEntry: async (entry: { prompt: string }) => { h.history.push(entry); },
  updateSessionHistoryDismissedAt: async () => null,
}));
vi.mock('@/lib/push-subscriptions', () => ({ getSubscriptions: async () => [{ endpoint: 'e' }], removeSubscription: async () => {}, isAnyDeviceVisible: () => false }));
vi.mock('@/lib/vapid-keys', () => ({ getVAPIDKeys: async () => ({ publicKey: '', privateKey: '' }) }));
vi.mock('web-push', () => ({ default: {
  setVapidDetails: () => {},
  sendNotification: async (_: unknown, payload: string) => { const { title, body } = JSON.parse(payload); h.push.push(`${title}: ${body}`); },
} }));

let dir: string;
let manager: Awaited<ReturnType<typeof start>>;
let clock = 0;

const start = async () => {
  delete (globalThis as { __ptStatusManager?: unknown }).__ptStatusManager;
  vi.resetModules();
  const { registerProvider } = await import('@/lib/providers/registry');
  const { claudeProvider } = await import('@/lib/providers/claude');
  registerProvider(claudeProvider);
  const { getStatusManager } = await import('@/lib/status-manager');
  const instance = getStatusManager();
  await instance.init();
  return instance;
};

const session = (status: string, extra: object = {}): TSession => ({
  pid: 9, sessionId: 'one', cwd: '/w', startedAt: 1000, status, statusUpdatedAt: ++clock + Date.now(), ...extra,
}) as TSession;
const see = (next: TSession) => { h.live = next; h.emit('pt-tab', next); };
const tab = () => manager.getAllForClient().tab;
const state = () => tab().cliState;
const settle = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

const append = (...entries: object[]) =>
  fs.appendFileSync(h.transcript!, entries.map((e) => `${JSON.stringify({ timestamp: new Date(Date.now() + clock + 5).toISOString(), ...e })}\n`).join(''));
const prompt = (content: string) => ({ type: 'user', message: { content } });
const snapshot = { type: 'file-history-snapshot', timestamp: undefined };
const reply = (text = 'Done.') => ({ type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text }] } });
const esc = { type: 'user', message: { content: [{ type: 'text', text: '[Request interrupted by user]' }] } };

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-status-'));
  Object.assign(h, { live: null, transcript: path.join(dir, 'one.jsonl'), push: [], history: [], agentWrites: 0 });
  h.tab = { id: 'tab', sessionName: 'pt-tab', name: 'tab', panelType: 'terminal' };
  fs.writeFileSync(h.transcript!, '');
  manager = await start();
});

afterEach(() => {
  manager.shutdown();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('a Claude started by hand in a terminal tab', () => {
  it('goes through a whole turn, with one notification that shows its prompt', async () => {
    see(session('idle'));
    await settle();
    expect(tab()).toMatchObject({ cliState: 'idle', liveAgent: true, agentProviderId: 'claude', agentSessionId: 'one' });

    see(session('busy'));
    append(prompt('fix the login'), snapshot);
    await vi.waitFor(() => expect(tab().lastUserMessage).toBe('fix the login'), 2000);
    expect(state()).toBe('busy');
    see(session('waiting'));
    await settle();
    expect(state()).toBe('needs-input');
    see(session('busy'));
    await settle();
    expect(state()).toBe('busy');

    append(reply());
    see(session('idle'));
    await vi.waitFor(() => expect(state()).toBe('ready-for-review'));
    await vi.waitFor(() => expect(h.history).toMatchObject([{ prompt: 'fix the login' }]), 2000);
    expect(h.push.map((p) => p.split(':')[0])).toEqual(['Input Required', 'Task Complete']);
    expect(h.push).toEqual(['Input Required: fix the login', 'Task Complete: fix the login']);
  });

  it('does not raise a dismissed result again', async () => {
    see(session('busy'));
    append(reply());
    see(session('idle'));
    await vi.waitFor(() => expect(state()).toBe('ready-for-review'));
    manager.dismissTab('tab');
    await manager.poll();
    see(session('idle'));
    await settle();
    expect(state()).toBe('idle');
    expect(h.push).toHaveLength(1);
  });

  it.each([
    ['a command without a reply', [], 0],
    ['Esc before any reply', [esc], 0],
    ['Esc after part of a reply', [{ type: 'assistant', message: { content: [{ type: 'text', text: 'Let me' }] } }], 200],
  ])('ends silently after %s', async (_, entries, escDelay) => {
    append(prompt('old'), { ...reply(), timestamp: new Date(Date.now() - 60_000).toISOString() });
    see(session('busy'));
    await settle();
    append(...entries);
    see(session('idle'));
    if (escDelay) {
      await settle(escDelay);
      append(esc);
    }
    await vi.waitFor(() => expect(state()).toBe('idle'), 2000);
    expect(h.push).toEqual([]);
  });

  it('shows each turn its own prompt, also after a compaction', async () => {
    for (const text of ['first', 'second']) {
      see(session('busy'));
      append(prompt(text), snapshot, reply(), { ...prompt('This session is being continued'), isCompactSummary: true }, reply());
      see(session('idle'));
      await vi.waitFor(() => expect(h.push.at(-1)).toBe(`Task Complete: ${text}`), 2000);
      clock += 10_000;
    }
    expect(h.push).toEqual(['Task Complete: first', 'Task Complete: second']);
  });

  it('does not show an old prompt for a turn that nobody typed', async () => {
    append({ ...prompt('old'), timestamp: new Date(Date.now() - 60_000).toISOString() });
    see(session('busy'));
    append(prompt('<task-notification>done</task-notification>'), reply());
    see(session('idle'));
    await vi.waitFor(() => expect(state()).toBe('ready-for-review'), 2000);
    expect(tab().lastUserMessage).toBeNull();
  });

  it('does not credit an earlier reply to a second turn that had none', async () => {
    see(session('busy'));
    append(reply());
    see(session('idle'));
    await vi.waitFor(() => expect(state()).toBe('ready-for-review'));
    clock += 1000;
    see(session('busy'));
    await settle();
    see(session('idle'));
    await vi.waitFor(() => expect(state()).toBe('idle'), 2000);
    expect(h.push).toHaveLength(1);
  });

  it('says nothing when a new prompt arrives while the end of the turn is checked', async () => {
    see(session('busy'));
    await settle();
    see(session('idle'));
    await settle(100);
    see(session('busy'));
    await settle(500);
    expect(state()).toBe('busy');
    expect(h.push).toEqual([]);
  });

  it('shows a session that is already busy when first seen', async () => {
    see(session('busy'));
    await settle();
    expect(state()).toBe('busy');
  });

  it('starts over after /clear, also while busy', async () => {
    append(prompt('first'));
    see(session('busy'));
    await vi.waitFor(() => expect(tab().lastUserMessage).toBe('first'), 2000);
    h.transcript = null;
    see(session('busy', { sessionId: 'two' }));
    await settle();
    expect(tab()).toMatchObject({ cliState: 'busy', agentSessionId: 'two', lastUserMessage: null });
  });

  it('clears everything silently when Claude is gone', async () => {
    see(session('busy'));
    await settle();
    see(null);
    await settle();
    expect(tab()).toMatchObject({ cliState: 'inactive', liveAgent: false, agentSessionId: null });
    expect(tab().agentProviderId).toBeUndefined();
    expect(h.push).toEqual([]);
  });

  it('keeps its data, ports and process through a poll, and out of the layout', async () => {
    append(prompt('fix the login'));
    see(session('busy'));
    await vi.waitFor(() => expect(tab().lastUserMessage).toBe('fix the login'));
    await manager.poll();
    expect(tab()).toMatchObject({
      cliState: 'busy', lastUserMessage: 'fix the login', agentSessionId: 'one', agentSummary: 'Fixing the login',
      terminalStatus: 'server', listeningPorts: [3000], currentProcess: 'claude',
    });
    expect(h.agentWrites).toBe(0);
    expect(h.tab).not.toHaveProperty('agentState');
  });

  it('is attached by the poll when the tab becomes a terminal tab later', async () => {
    h.live = session('busy');
    await manager.poll();
    await settle();
    expect(state()).toBe('busy');
  });

  it('keeps an unread result and sends nothing when the poll attaches it', async () => {
    h.tab.panelType = 'claude-code';
    h.tab.cliState = 'needs-input';
    manager.shutdown();
    manager = await start();
    h.tab.panelType = 'terminal';
    h.live = session('waiting');
    await manager.poll();
    await settle();
    expect(tab()).toMatchObject({ cliState: 'needs-input', liveAgent: true });
    expect(h.push).toEqual([]);
  });

  it('leaves the state to hooks when Claude has them', async () => {
    see(session('idle'));
    await settle();
    manager.handleProviderEvent('claude', 'pt-tab', { kind: 'prompt-submit' });
    manager.handleProviderEvent('claude', 'pt-tab', { kind: 'stop' });
    see(session('busy'));
    see(session('idle'));
    await settle();
    expect(state()).toBe('ready-for-review');
    expect(h.push).toHaveLength(1);
    see(null);
    expect(state()).toBe('inactive');
  });

  it('is ignored in a Claude tab', async () => {
    h.tab.panelType = 'claude-code';
    manager.shutdown();
    manager = await start();
    see(session('busy'));
    await settle();
    expect(state()).toBe('idle');
    expect(tab().liveAgent).toBeFalsy();
  });
});

describe('after a server restart', () => {
  it.each([
    ['busy', 'busy', 'busy'],
    ['idle', 'waiting', 'needs-input'],
    ['busy', 'idle', 'ready-for-review'],
    ['needs-input', 'idle', 'ready-for-review'],
    ['ready-for-review', 'idle', 'ready-for-review'],
    ['inactive', 'idle', 'idle'],
    ['needs-input', null, 'inactive'],
    ['ready-for-review', null, 'inactive'],
    ['busy', null, 'inactive'],
    ['idle', null, 'idle'],
  ])('saved %s with a session that is %s becomes %s, silently', async (saved, status, expected) => {
    manager.shutdown();
    h.tab.cliState = saved;
    append(prompt('p'), reply());
    h.live = status ? session(status) : null;
    manager = await start();
    expect(state()).toBe(expected);
    await settle();
    expect(h.push).toEqual([]);
  });

  it('does not call an interrupted turn finished', async () => {
    manager.shutdown();
    h.tab.cliState = 'busy';
    append(prompt('p'), reply(), esc);
    h.live = session('idle');
    manager = await start();
    expect(state()).toBe('idle');
  });
});
