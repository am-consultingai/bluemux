import { beforeEach, describe, expect, it, vi } from 'vitest';

type TExecCallback = (err: Error | null, result?: { stdout: string; stderr: string }) => void;

const execFile = vi.hoisted(() => vi.fn());
const readLayoutFile = vi.hoisted(() => vi.fn());

vi.mock('child_process', async (importOriginal) => ({
  ...(await importOriginal<typeof import('child_process')>()),
  execFile,
}));
vi.mock('@/lib/layout-store', () => ({
  readLayoutFile,
  resolveLayoutFile: (id: string) => id,
  collectAllTabs: (root: { tabs: unknown[] }) => root.tabs,
}));

import { getAllPanesInfo } from '@/lib/tmux';
import { getChildPids, getProcessArgs } from '@/lib/process-utils';
import { getRunningProcesses } from '@/lib/workspace-processes';

const failure = (fields: object) => Object.assign(new Error('command failed'), fields);

let panes: string[];
let children: Record<string, Record<string, string>>;
let tmuxError: Error | null;
let pgrepError: Error | null;
let psError: Error | null;

const run = (command: string, args: string[]): string => {
  if (command === 'tmux') {
    if (tmuxError) throw tmuxError;
    return panes.join('\n');
  }
  if (command === 'pgrep') {
    if (pgrepError) throw pgrepError;
    const pids = Object.keys(children[args[1]] ?? {});
    if (pids.length === 0) throw failure({ code: 1 });
    return pids.join('\n');
  }
  if (psError) throw psError;
  const all = Object.assign({}, ...Object.values(children)) as Record<string, string>;
  if (!all[args[1]]) throw failure({ code: 1 });
  return all[args[1]];
};

const pane = (session: string, command: string, pid: number) => `${session}\t${command}\t/tmp\t${pid}\t0`;

beforeEach(() => {
  panes = [];
  children = {};
  tmuxError = null;
  pgrepError = null;
  psError = null;
  readLayoutFile.mockResolvedValue({ root: { tabs: [{ sessionName: 'a' }, { sessionName: 'b' }, { sessionName: 'web' }] } });
  execFile.mockImplementation((command: string, args: string[], options: unknown, callback?: TExecCallback) => {
    const done = (callback ?? options) as TExecCallback;
    try {
      done(null, { stdout: run(command, args), stderr: '' });
    } catch (err) {
      done(err as Error);
    }
  });
});

describe('getRunningProcesses', () => {
  it('finds nothing in idle shells and in tabs without a session', async () => {
    panes = [pane('a', 'bash', 10), pane('other', 'node', 99)];
    expect(await getRunningProcesses('ws')).toEqual([]);
  });

  it('names foreground programs once, in tab order', async () => {
    panes = [pane('b', 'node', 20), pane('a', 'claude', 10)];
    expect(await getRunningProcesses('ws')).toEqual(['claude', 'node']);
    panes = [pane('a', 'claude', 10), pane('b', 'claude', 20)];
    expect(await getRunningProcesses('ws')).toEqual(['claude']);
  });

  it('names background jobs and nested shells behind an idle prompt', async () => {
    panes = [pane('a', 'bash', 10)];
    children = { 10: { 11: '/usr/bin/python3 -m http.server', 12: '-bash' } };
    expect(await getRunningProcesses('ws')).toEqual(['python3', 'bash']);
  });

  it('ignores the zsh prompt helper', async () => {
    panes = [pane('a', 'zsh', 10)];
    children = { 10: { 11: '/home/u/.cache/gitstatus/gitstatusd-linux-x86_64 -G v1' } };
    expect(await getRunningProcesses('ws')).toEqual([]);
  });

  it.each([
    'no server running on /tmp/tmux-1000/bluemux',
    'error connecting to /tmp/tmux-1000/bluemux (No such file or directory)',
  ])('treats a missing tmux server as idle: %s', async (stderr) => {
    tmuxError = failure({ code: 1, stderr });
    expect(await getRunningProcesses('ws')).toEqual([]);
  });

  it('throws when tmux cannot be asked', async () => {
    tmuxError = failure({ code: 1, stderr: 'error connecting to /tmp/x (Permission denied)' });
    await expect(getRunningProcesses('ws')).rejects.toThrow();
    tmuxError = failure({ killed: true, code: null });
    await expect(getRunningProcesses('ws')).rejects.toThrow();
  });

  it('throws when child processes cannot be listed', async () => {
    panes = [pane('a', 'bash', 10)];
    pgrepError = failure({ code: 'ENOENT' });
    await expect(getRunningProcesses('ws')).rejects.toThrow();
  });

  it('throws when a child process cannot be inspected, but skips one that just ended', async () => {
    panes = [pane('a', 'bash', 10)];
    children = { 10: { 11: 'node server.js' } };
    psError = failure({ code: 'EAGAIN' });
    await expect(getRunningProcesses('ws')).rejects.toThrow();
    psError = failure({ code: 1 });
    expect(await getRunningProcesses('ws')).toEqual([]);
  });

  it('throws when the layout is unreadable', async () => {
    readLayoutFile.mockResolvedValue(null);
    await expect(getRunningProcesses('ws')).rejects.toThrow('unreadable');
  });
});

describe('forgiving variants used elsewhere', () => {
  it('still return nothing on failure', async () => {
    tmuxError = failure({ code: 1, stderr: 'boom' });
    pgrepError = failure({ code: 2 });
    expect((await getAllPanesInfo()).size).toBe(0);
    expect(await getChildPids(1)).toEqual([]);
    psError = failure({ code: 2 });
    expect(await getProcessArgs(1)).toBeNull();
  });
});
