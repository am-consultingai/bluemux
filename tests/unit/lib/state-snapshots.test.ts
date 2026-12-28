import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const warn = vi.hoisted(() => vi.fn());
vi.mock('@/lib/logger', () => ({ createLogger: () => ({ warn }) }));

let home: string;
const base = (...parts: string[]) => path.join(home, '.bluemux', ...parts);
const snapshots = () => (fs.existsSync(base('snapshots')) ? fs.readdirSync(base('snapshots')).sort() : []);
const write = (file: string, content: object | string) => {
  fs.mkdirSync(path.dirname(base(file)), { recursive: true });
  fs.writeFileSync(base(file), typeof content === 'string' ? content : JSON.stringify(content));
};
const saveTab = (tab: object, extra: object = {}) =>
  write('workspaces/ws-1/layout.json', { root: { type: 'pane', id: 'p', tabs: [{ id: 't', name: '', ...tab }], activeTabId: 't' }, ...extra });

let now = Date.parse('2026-12-28T10:00:00Z');
const take = async () => {
  vi.setSystemTime(now += 1000);
  vi.resetModules();
  const { takeStartSnapshot } = await import('@/lib/state-snapshots');
  await takeStartSnapshot();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  warn.mockClear();
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-snapshots-'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  write('workspaces.json', { workspaces: [{ id: 'ws-1', name: 'one', directories: ['/w'] }], groups: [], updatedAt: '1' });
  saveTab({ cwd: '/w' });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('takeStartSnapshot', () => {
  it('copies the state exactly as the last run left it, old tab types included', async () => {
    saveTab({ panelType: 'claude-code', claudeSessionId: 'old' });
    write('workspaces/ws-1/message-history.json', '[]');
    await take();
    const [name] = snapshots();
    expect(fs.readFileSync(base('snapshots', name, 'workspaces/ws-1/layout.json'), 'utf-8')).toBe(fs.readFileSync(base('workspaces/ws-1/layout.json'), 'utf-8'));
    expect(fs.readdirSync(base('snapshots', name, 'workspaces/ws-1'))).toEqual(['layout.json']);
    expect(fs.statSync(base('snapshots', name, 'workspaces.json')).mode & 0o777).toBe(0o600);
  });

  it('ignores changes that nobody would miss', async () => {
    await take();
    saveTab({ cwd: '/w', cliState: 'busy', lastUserMessage: 'x', terminalRatio: 40 }, { updatedAt: '2' });
    await take();
    expect(snapshots()).toHaveLength(1);
  });

  it.each([
    ['a folder', { cwd: '/other' }],
    ['a conversation', { cwd: '/w', claudeResume: { sessionId: 's', cwd: '/w' } }],
    ['a name', { cwd: '/w', name: 'x' }],
  ])('notices %s', async (_, tab) => {
    await take();
    saveTab(tab);
    await take();
    expect(snapshots()).toHaveLength(2);
  });

  it('keeps the newest ten and clears interrupted ones', async () => {
    write('snapshots/.tmp-old/workspaces.json', '{}');
    for (let i = 0; i < 12; i++) {
      saveTab({ cwd: `/${i}` });
      await take();
    }
    const names = snapshots();
    expect(names).toHaveLength(10);
    expect(fs.readFileSync(base('snapshots', names[0], 'workspaces/ws-1/layout.json'), 'utf-8')).toContain('"/2"');
  });

  it('copies damaged files too, and does nothing without any state', async () => {
    write('workspaces/ws-1/layout.json', '{"root":');
    await take();
    expect(snapshots()).toHaveLength(1);
    fs.rmSync(base('workspaces.json'));
    await take();
    expect(snapshots()).toHaveLength(1);
  });

  it('never stops the start, and leaves nothing half written', async () => {
    fs.mkdirSync(base('snapshots'));
    const { default: fsPromises } = await import('fs/promises');
    vi.spyOn(fsPromises, 'writeFile').mockRejectedValue(new Error('disk full'));
    await take();
    expect(warn).toHaveBeenCalledOnce();
    expect(snapshots()).toEqual([]);
  });
});
