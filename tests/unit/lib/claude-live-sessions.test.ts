import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ILiveClaudeSession } from '@/lib/providers/claude/live-sessions';

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/platform', () => ({ isLinux: true }));

const processes = new Map<number, { startTicks: string; parent: number }>();
vi.mock('@/lib/process-utils', () => ({
  getLinuxProcessStartTicks: async (pid: number) => processes.get(pid)?.startTicks ?? null,
  getParentPid: async (pid: number) => processes.get(pid)?.parent ?? null,
  getProcessArgs: async () => null,
}));

let home: string;
let live: { refresh: () => Promise<void>; stop: () => void; get: (name: string) => ILiveClaudeSession | null };
const changes: [string, string | null | undefined][] = [];

const dir = () => path.join(home, '.claude/sessions');
const write = (pid: number, extra: object = {}) => {
  fs.mkdirSync(dir(), { recursive: true });
  fs.writeFileSync(path.join(dir(), `${pid}.json`), JSON.stringify({
    pid, sessionId: `id-${pid}`, cwd: '/w', startedAt: pid, kind: 'interactive', entrypoint: 'cli',
    procStart: `t${pid}`, tmux: 'pt-tab:@1.%1', status: 'idle', statusUpdatedAt: 1, ...extra,
  }));
};
const run = (pid: number, parent = 1) => processes.set(pid, { startTicks: `t${pid}`, parent });

beforeEach(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-live-'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  vi.resetModules();
  processes.clear();
  changes.length = 0;
  const { LiveClaudeSessions } = await import('@/lib/providers/claude/live-sessions');
  live = new LiveClaudeSessions((name, session) => changes.push([name, session && session.status]));
});

afterEach(() => {
  live.stop();
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('LiveClaudeSessions', () => {
  it('finds the session of a tmux tab and reports changes once', async () => {
    run(10);
    write(10, { status: 'busy' });
    await live.refresh();
    await live.refresh();
    expect(live.get('pt-tab')).toMatchObject({ pid: 10, sessionId: 'id-10', status: 'busy' });
    expect(changes).toEqual([['pt-tab', 'busy']]);
  });

  it.each([
    ['a dead process', {}, false],
    ['a reused pid', { procStart: 'older' }, true],
    ['a background session', { kind: 'bg' }, true],
    ['a headless run', { entrypoint: 'sdk-cli' }, true],
    ['a session outside tmux', { tmux: undefined }, true],
  ])('ignores %s', async (_, extra, isRunning) => {
    if (isRunning) run(10);
    write(10, extra);
    await live.refresh();
    expect(changes).toEqual([]);
  });

  it('ignores a Claude started by the one in the tab', async () => {
    run(10);
    run(11, 10);
    run(12, 11);
    write(10);
    write(12, { status: 'busy' });
    await live.refresh();
    expect(live.get('pt-tab')?.pid).toBe(10);
  });

  it('takes the latest of two unrelated sessions in one tab', async () => {
    run(10);
    run(20);
    write(10);
    write(20);
    await live.refresh();
    expect(live.get('pt-tab')?.pid).toBe(20);
  });

  it('keeps the last known status while a file is half written', async () => {
    run(10);
    write(10, { status: 'busy' });
    await live.refresh();
    fs.writeFileSync(path.join(dir(), '10.json'), '{"pid":10,');
    await live.refresh();
    expect(live.get('pt-tab')?.status).toBe('busy');
  });

  it('reads shell as idle and leaves an unknown status open', async () => {
    run(10);
    write(10, { status: 'shell' });
    await live.refresh();
    write(10, { status: 'dreaming' });
    await live.refresh();
    expect(changes).toEqual([['pt-tab', 'idle'], ['pt-tab', null]]);
  });

  it('reports a session whose process was killed', async () => {
    run(10);
    write(10);
    await live.refresh();
    processes.clear();
    await live.refresh();
    expect(changes.at(-1)).toEqual(['pt-tab', null]);
    expect(live.get('pt-tab')).toBeNull();
  });

  it('starts watching once the folder exists', async () => {
    await live.refresh();
    run(10);
    write(10);
    await live.refresh();
    write(10, { status: 'busy' });
    await vi.waitFor(() => expect(live.get('pt-tab')?.status).toBe('busy'));
  });
});
