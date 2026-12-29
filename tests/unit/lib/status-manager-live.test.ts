import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ILiveClaudeSession } from '@/lib/providers/claude/live-sessions';

type TSession = ILiveClaudeSession | null;

const h = vi.hoisted(() => ({ followed: [] as object[], typed: [] as string[], typeResult: 'sent', syncTabNames: true, forgotten: [] as [string, string][],
  emit: (_name: string, _session: unknown): void => {},
  live: null as unknown,
  tab: {} as Record<string, unknown>,
  transcript: null as string | null,
  push: [] as string[],
  history: [] as { prompt: string }[],
  agentWrites: 0,
  panePid: 5,
  command: 'claude',
  pasted: [] as string[],
  folders: [] as Record<string, string>[],
  shellFolder: '/w',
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
  updateTabCliStatus: async (_: string, cliState: string, _dismissedAt: unknown, hasOpenQuestion: boolean) => { Object.assign(h.tab, { cliState, hasOpenQuestion }); },
  updateTabAgentSummary: async () => { h.agentWrites++; },
  updateTabAgentState: async () => { h.agentWrites++; },
  updateTabClaudeResume: async (_: string, next: { sessionId: string; cwd: string } | null) => {
    if (next) h.tab.claudeResume = next;
    else delete h.tab.claudeResume;
  },
  forgetWaitingClaude: async (name: string, sessionId: string) => { h.forgotten.push([name, sessionId]); },
  followClaudeName: async (_: string, claude: object) => { h.followed.push(claude); },
  saveTabFolders: async (_: string, folders: Map<string, string>) => { h.folders.push(Object.fromEntries(folders)); },
  parseSessionName: () => null,
  setLayoutReconciler: () => {},
}));
vi.mock('@/lib/tmux', () => ({
  getAllPanesInfo: async () => new Map([['pt-tab', { command: h.command, path: '/w', pid: h.panePid }]]),
  getListeningPorts: async () => [3000],
  getPaneCurrentCommand: async () => h.command,
  pasteText: async (_: string, text: string) => { h.pasted.push(text); },
  getPaneTitle: async () => '✳ Fixing the login',
  getSessionCwd: async () => null,
  getSessionPanePid: async () => h.panePid,
  SAFE_SHELLS: new Set(['bash']),
}));
vi.mock('@/lib/claude-rename', () => ({ typeRename: async (_: string, name: string) => { h.typed.push(name); return h.typeResult; } }));
vi.mock('@/lib/config-store', async (original) => ({ ...(await original<object>()), getConfig: async () => ({ syncTabNames: h.syncTabNames }) }));
vi.mock('@/lib/process-utils', () => ({ getProcessCwds: async (pids: number[]) => new Map(pids.map((pid) => [pid, h.shellFolder])), getChildPids: async () => [], getProcessArgs: async () => null, getProcessCwd: async () => null, isProcessRunning: async () => false }));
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
  pid: 9, sessionId: 'one', cwd: '/w', startedAt: 1000, name: null, nameSince: 0, hasBackgroundWork: false, status, statusUpdatedAt: ++clock + Date.now(), ...extra,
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
  Object.assign(h, { followed: [], typed: [], typeResult: 'sent', syncTabNames: true, forgotten: [], folders: [], shellFolder: '/w', pasted: [], panePid: 5, command: 'claude', live: null, transcript: path.join(dir, 'one.jsonl'), push: [], history: [], agentWrites: 0 });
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

  it('needs the user when the reply ends with a question, until the user replies', async () => {
    see(session('busy'));
    append(prompt('deploy it'), snapshot, reply('Built. Should I restart it?'));
    see(session('idle', { hasBackgroundWork: true }));
    await vi.waitFor(() => expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: true, hasBackgroundWork: true }));
    await vi.waitFor(() => expect(h.push).toEqual(['Input Required: deploy it']));
    manager.dismissTab('tab');
    expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: true });

    manager.shutdown();
    manager = await start();
    expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: true });

    // Claude goes on by itself when a background command ends or another Claude writes to it
    const at = (ms: number) => ({ timestamp: new Date(Date.now() + ms).toISOString() });
    see(session('busy', { statusUpdatedAt: Date.now() + 10_000 }));
    await settle();
    expect(tab()).toMatchObject({ cliState: 'busy', asksUser: false, hasBackgroundWork: false });
    append({ ...prompt('Another Claude session sent a message:\n<teammate-message>approved'), ...at(10_100) }, { ...reply('The tests passed.'), ...at(10_200) });
    see(session('idle'));
    await vi.waitFor(() => expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: true }), 3000);

    // The last reply has no question, so this has to be saved
    await settle();
    manager.shutdown();
    manager = await start();
    expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: true });

    see(session('busy', { statusUpdatedAt: Date.now() + 20_000 }));
    append({ ...prompt('yes'), ...at(20_100) }, { ...reply('Restarted.'), ...at(20_200) });
    see(session('idle'));
    await vi.waitFor(() => expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: false }), 3000);
    manager.dismissTab('tab');
    expect(state()).toBe('idle');
  });

  it('takes a prompt that was interrupted for an answer', async () => {
    const at = (ms: number) => ({ timestamp: new Date(Date.now() + ms).toISOString() });
    see(session('busy'));
    append(prompt('x'), snapshot, reply('Go on?'));
    see(session('idle'));
    await vi.waitFor(() => expect(tab().asksUser).toBe(true));
    see(session('busy', { statusUpdatedAt: Date.now() + 10_000 }));
    append({ ...prompt('no'), ...at(10_100) }, { ...esc, ...at(10_200) });
    see(session('idle', { statusUpdatedAt: Date.now() + 10_300 }));
    await vi.waitFor(() => expect(state()).toBe('idle'), 3000);
    see(session('busy', { statusUpdatedAt: Date.now() + 20_000 }));
    append({ ...reply('Background job finished.'), ...at(20_100) });
    see(session('idle', { statusUpdatedAt: Date.now() + 20_200 }));
    await vi.waitFor(() => expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: false }), 3000);
  });

  it('keeps the question through turns of its own, right after the prompt and without a reply', async () => {
    const now = Date.now();
    const at = (ms: number) => ({ timestamp: new Date(now + ms).toISOString() });
    see(session('busy', { statusUpdatedAt: now }));
    append({ ...prompt('x'), ...at(-10) }, { ...reply('Go on?'), ...at(500) });
    see(session('idle', { statusUpdatedAt: now + 600 }));
    await vi.waitFor(() => expect(tab().asksUser).toBe(true));
    see(session('busy', { statusUpdatedAt: now + 3000 }));
    append({ ...reply('A job ended.'), ...at(3100) });
    see(session('idle', { statusUpdatedAt: now + 3200 }));
    await vi.waitFor(() => expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: true }), 3000);
    see(session('busy', { statusUpdatedAt: now + 9000 }));
    await settle();
    see(session('idle', { statusUpdatedAt: now + 9100 }));
    await vi.waitFor(() => expect(tab()).toMatchObject({ cliState: 'ready-for-review', asksUser: true }), 3000);
  });

  it('lets the user dismiss a question', async () => {
    see(session('busy'));
    append(prompt('x'), snapshot, reply('Anything else?'));
    see(session('idle'));
    await vi.waitFor(() => expect(tab().asksUser).toBe(true));
    manager.dismissTab('tab', { isExplicit: true });
    expect(tab()).toMatchObject({ cliState: 'idle', asksUser: false });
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

  it('shows a session started by bluemux like any other: right prompt, answered question, one notification', async () => {
    see(session('idle'));
    await settle();
    const hook = (kind: string) => manager.handleProviderEvent('claude', 'pt-tab', { kind } as never);
    hook('session-start');
    append(prompt('fix the login'));
    hook('prompt-submit');
    see(session('busy'));
    await vi.waitFor(() => expect(tab().lastUserMessage).toBe('fix the login'), 2000);
    hook('notification');
    see(session('waiting'));
    await settle();
    see(session('busy'));
    await settle();
    expect(state()).toBe('busy');
    hook('pre-compact');
    expect(tab().compactingSince).toBeTruthy();
    append(reply());
    hook('stop');
    see(session('idle'));
    await vi.waitFor(() => expect(state()).toBe('ready-for-review'), 2000);
    await settle();
    expect(h.push).toEqual(['Input Required: fix the login', 'Task Complete: fix the login']);
  });

  it('keeps using hooks while the session file has no status', async () => {
    see(session(null as never));
    await settle();
    manager.handleProviderEvent('claude', 'pt-tab', { kind: 'prompt-submit' });
    expect(state()).toBe('busy');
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

describe('the conversation to reopen', () => {
  const started = () => manager.handleProviderEvent('claude', 'pt-tab', { kind: 'session-start' });
  const restart = async () => {
    manager.shutdown();
    manager = await start();
  };
  const leaveClaude = async (after = 30_000) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    see(null);
    h.command = 'bash';
    await vi.advanceTimersByTimeAsync(after);
    vi.useRealTimers();
    await settle();
  };

  // Sessions in these tests start at 1000, long before the server; this one starts now
  const startingNow = (status = 'idle', extra: object = {}) => session(status, { startedAt: Date.now() + 1, pid: ++pid, ...extra });
  let pid = 100;

  it.each([['before the server', session], ['now', startingNow]])('is saved for every Claude, started %s, and follows /clear', async (_, make) => {
    const live = make('idle');
    see(live);
    await settle();
    expect(h.tab.claudeResume).toEqual({ sessionId: 'one', cwd: '/w' });
    see({ ...live!, sessionId: 'two' });
    await settle();
    expect(h.tab.claudeResume).toEqual({ sessionId: 'two', cwd: '/w' });
  });

  it('is no longer waited for in other tabs once it runs', async () => {
    manager.registerTab('other', { ...manager.getAllForClient().tab, tmuxSession: 'pt-other', panelType: 'terminal' } as never);
    see(startingNow());
    await settle();
    expect(h.forgotten).toEqual([['pt-other', 'one']]);
  });

  it('survives a tmux reset while the old Claude is still ending', async () => {
    see(startingNow());
    await settle();
    h.tab.claudeResume = { ...(h.tab.claudeResume as object), isWaiting: true };
    h.command = 'bash';
    await manager.rescan();
    expect(h.tab.claudeResume).toMatchObject({ isWaiting: true });
    see(null);
    see(startingNow());
    await settle();
    expect(h.tab.claudeResume).toMatchObject({ sessionId: 'one' });
    expect(tab().liveAgent).toBe(true);
  });

  it('is not forgotten while it waits to be reopened, also not in a tab with a plain shell', async () => {
    h.tab.claudeResume = { sessionId: 'one', cwd: '/w', isWaiting: true };
    h.command = 'bash';
    await restart();
    await restart();
    expect(h.tab.claudeResume).toMatchObject({ sessionId: 'one', isWaiting: true });
    see(startingNow('idle', { sessionId: 'new' }));
    await settle();
    expect(h.tab.claudeResume).toEqual({ sessionId: 'new', cwd: '/w' });
  });

  it('is forgotten 30 seconds after the user left Claude', async () => {
    see(session('idle'));
    started();
    await settle();
    await leaveClaude(29_000);
    expect(h.tab.claudeResume).toBeDefined();
    see(session('idle'));
    await settle();
    await leaveClaude();
    expect(h.tab.claudeResume).toBeUndefined();
  });

  it('is kept when tmux was restarted meanwhile', async () => {
    see(session('idle'));
    started();
    await settle();
    h.panePid = 6;
    await leaveClaude();
    expect(h.tab.claudeResume).toBeDefined();
  });

  it('is kept while a resumed Claude is slow to appear, or never does', async () => {
    h.tab.claudeResume = { sessionId: 'one', cwd: '/w', isWaiting: true };
    h.command = 'bash';
    await restart();
    manager.expectResume('tab', 'one');
    expect(tab()).toMatchObject({ agentSessionId: 'one', agentProviderId: 'claude' });
    await manager.poll();
    expect(tab().agentSessionId).toBe('one');
    expect(h.tab.claudeResume).toBeDefined();
  });

  it('is forgotten at a server start when the terminal is there without Claude', async () => {
    h.tab.claudeResume = { sessionId: 'one', cwd: '/w' };
    h.command = 'bash';
    await restart();
    expect(h.tab.claudeResume).toBeUndefined();
  });
});

describe('text for Claude', () => {
  it.each([['idle', true], ['busy', true], ['waiting', false]])('while it is %s → given: %s', async (status, expected) => {
    see(session(status));
    await settle();
    expect(await manager.giveInput('tab', 'x')).toBe(expected);
    expect(h.pasted).toEqual(expected ? ['x'] : []);
  });

  it('is refused without a session', async () => {
    expect(await manager.giveInput('tab', 'x')).toBe(false);
  });

  it('waits for the session file, not only for the start hook, and is given once', async () => {
    manager.giveInputWhenReady('tab', 'explain');
    manager.handleProviderEvent('claude', 'pt-tab', { kind: 'session-start' });
    await settle(500);
    expect(h.pasted).toEqual([]);
    see(session('idle'));
    await vi.waitFor(() => expect(h.pasted).toEqual(['explain']));
    see(session('idle'));
    await settle(400);
    expect(h.pasted).toHaveLength(1);
  });

  it('waits while Claude asks something at its start', async () => {
    manager.giveInputWhenReady('tab', 'explain');
    see(session('waiting'));
    await settle(400);
    expect(h.pasted).toEqual([]);
  });

  it('is given some time after the start hook when there is no session file', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    manager.giveInputWhenReady('tab', 'explain');
    manager.handleProviderEvent('claude', 'pt-tab', { kind: 'session-start' });
    await vi.advanceTimersByTimeAsync(5_000);
    vi.useRealTimers();
    expect(h.pasted).toEqual(['explain']);
  });
});

it('sees Claude in the session list tab as soon as it becomes a terminal', async () => {
  h.tab.panelType = 'agent-sessions';
  manager.shutdown();
  manager = await start();
  see(session('busy'));
  await settle();
  expect(tab().liveAgent).toBeFalsy();
  manager.markAsTerminal('tab');
  await settle();
  expect(tab()).toMatchObject({ liveAgent: true, cliState: 'busy' });
});

describe('the folder of a tab', () => {
  it('is saved by the poll when the shell moved, whatever runs in front', async () => {
    h.tab.cwd = '/w';
    h.command = 'vim';
    await manager.poll();
    expect(h.folders).toEqual([]);
    h.shellFolder = '/w/sub';
    await manager.poll();
    expect(h.folders).toEqual([{ tab: '/w/sub' }]);
  });
});

describe('the context', () => {
  const reply = (id: string, tokens: number) => ({
    type: 'assistant', timestamp: new Date().toISOString(),
    message: { id, model: 'claude-opus-5-6', role: 'assistant', stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: tokens, output_tokens: 1 } },
  });
  const shows = (tokens: number | null) => vi.waitFor(() => expect(tab().context?.tokens ?? null).toBe(tokens), 7000);

  it('follows the replies, also one that comes just after a read', async () => {
    see(session('busy'));
    await settle(200);
    append(prompt('p'), reply('a', 100_000));
    await shows(100_000);
    append(reply('b', 400_000));
    await shows(400_000);
  }, 15_000);

  it('is read at once when Claude asks something', async () => {
    see(session('busy'));
    await settle(200);
    append(prompt('p'), reply('a', 100_000));
    await shows(100_000);
    append(reply('b', 300_000));
    see(session('waiting'));
    await vi.waitFor(() => expect(tab().context?.tokens).toBe(300_000), 1500);
  });

  it('goes away with Claude, and when the tab becomes a Codex tab', async () => {
    append(prompt('p'), reply('a', 100_000));
    see(session('idle'));
    await shows(100_000);
    see(null);
    await shows(null);
    see(session('idle', { pid: 77 }));
    await shows(100_000);
    h.tab.panelType = 'codex-cli';
    await manager.poll();
    expect(tab().context ?? null).toBeNull();
    h.tab.panelType = 'terminal';
  });
});

describe('one name for the tab and its Claude', () => {
  const named = (name: string | null, extra: object = {}) => session('idle', { name, nameSince: Date.now(), ...extra });
  const last = () => h.followed.at(-1);
  const NAME_SETTLES = 1_100;

  it('takes the name of a resumed conversation, which comes a moment later, only as an offer', async () => {
    see(named(null));
    await settle();
    see(named('alpha', { nameSince: 1 }));
    await settle();
    expect(last()).toEqual({ sessionId: 'one', name: 'alpha', isNew: false });
  });

  it('types the old name again when the tab gets it back before Claude answered', async () => {
    see(named('x'));
    await settle();
    await manager.renameLiveClaude('tab', 'y');
    await settle();
    await manager.renameLiveClaude('tab', 'x');
    await settle();
    expect(h.typed).toEqual(['y', 'x']);
  });

  it('follows Claude: at the start as an offer, on /rename at once', async () => {
    see(named('fix'));
    await settle();
    expect(last()).toEqual({ sessionId: 'one', name: 'fix', isNew: false });
    await settle(NAME_SETTLES);
    see(named('better'));
    await settle();
    expect(last()).toEqual({ sessionId: 'one', name: 'better', isNew: true });
    see(named(null, { sessionId: 'two' }));
    await settle();
    expect(last()).toEqual({ sessionId: 'two', name: null, isNew: false });
    expect(h.typed).toEqual([]);
  });

  it('passes the name of the tab on, and takes the answer for what it is', async () => {
    see(named('fix'));
    await settle();
    const before = h.followed.length;
    await manager.renameLiveClaude('tab', 'mine');
    await settle();
    expect(h.typed).toEqual(['mine']);
    see(named('mine-cut'));
    await settle();
    expect(h.followed).toHaveLength(before);
    await settle(NAME_SETTLES);
    see(named('by hand'));
    await settle();
    expect(last()).toMatchObject({ name: 'by hand', isNew: true });
  });

  it('waits until Claude is idle, and only the last name counts', async () => {
    see(session('busy'));
    await settle();
    await manager.renameLiveClaude('tab', 'a');
    await manager.renameLiveClaude('tab', 'b');
    await settle();
    expect(h.typed).toEqual([]);
    see(named(null));
    await vi.waitFor(() => expect(h.typed).toEqual(['b']), 3000);
  });

  it('tries again after the next key when it was not possible', async () => {
    const { passInput } = await import('@/lib/terminal-input-gate');
    see(named(null));
    await settle();
    h.typeResult = 'not-now';
    await manager.renameLiveClaude('tab', 'a');
    await settle();
    h.typeResult = 'sent';
    passInput('pt-tab', '\x1b[<0;1;1M', () => {});
    await settle();
    expect(h.typed).toEqual(['a']);
    passInput('pt-tab', 'x', () => {});
    await settle(500);
    expect(h.typed).toEqual(['a']);
    await vi.waitFor(() => expect(h.typed).toEqual(['a', 'a']), 4000);
  }, 8000);

  it.each([
    ['the name is removed', async () => { await manager.renameLiveClaude('tab', ''); }],
    ['Claude has it already', async () => { see(named('same')); await settle(); await manager.renameLiveClaude('tab', 'same'); }],
    ['it is switched off', async () => { h.syncTabNames = false; await manager.renameLiveClaude('tab', 'x'); }],
    ['another conversation started', async () => { see(session('busy')); await settle(); await manager.renameLiveClaude('tab', 'x'); see(named(null, { sessionId: 'two' })); }],
    ['Claude got a newer name', async () => { see(session('busy')); await settle(); await manager.renameLiveClaude('tab', 'x'); await settle(NAME_SETTLES); see(session('busy', { name: 'newer', nameSince: Date.now() + 5 })); await settle(); see(named('newer')); }],
  ])('types nothing when %s', async (_, act) => {
    see(named(null));
    await settle();
    await act();
    await settle(150);
    expect(h.typed).toEqual([]);
  });

  it('ignores a name from before the tab was renamed', async () => {
    see(session('busy'));
    await settle();
    await manager.renameLiveClaude('tab', 'mine');
    const before = h.followed.length;
    see(session('busy', { name: 'older', nameSince: Date.now() - 5000 }));
    await settle();
    expect(h.followed).toHaveLength(before);
  });
});
