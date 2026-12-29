import type { ILink, ILinkProvider, Terminal } from '@xterm/xterm';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attachTerminalFileLinks } from '@/lib/terminal-file-links';

const COLS = 30;

beforeEach(() => { vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} }); });
afterEach(() => { vi.unstubAllGlobals(); });

/** The links that a hover on the row finds, with the cells they cover. */
const linksOn = async (rows: string[], row: number, existing: string[]) => {
  let provider: ILinkProvider | null = null;
  const line = (text: string) => ({ getCell: (x: number) => ({ getWidth: () => 1, getChars: () => text[x] ?? '' }) });
  const terminal = {
    cols: COLS,
    buffer: { active: { length: rows.length, getLine: (y: number) => (rows[y] === undefined ? undefined : line(rows[y])) } },
    registerLinkProvider: (it: ILinkProvider) => { provider = it; return { dispose: () => {} }; },
    onRender: () => ({ dispose: () => {} }),
  } as unknown as Terminal;
  attachTerminalFileLinks(terminal, {
    isEnabled: () => true,
    opensOnPlainClick: () => true,
    check: async (paths) => new Map(paths.filter((path) => existing.includes(path)).map((path) => [path, 'open'] as const)),
    open: () => {},
    onHover: () => {},
  });
  const links = await new Promise<ILink[] | undefined>((resolve) => provider!.provideLinks(row, resolve));
  return (links ?? []).map(({ text, range: { start, end } }) => `${text} ${start.x},${start.y}-${end.x},${end.y}`);
};

it('joins a path that Claude broke onto an indented row, from both rows', async () => {
  const rows = ['', '  see /home/me/projects/blu', '  emux/a.png now'];
  const link = '/home/me/projects/bluemux/a.png 7,2-12,3';
  expect(await linksOn(rows, 2, ['/home/me/projects/bluemux/a.png'])).toEqual([link]);
  expect(await linksOn(rows, 3, ['/home/me/projects/bluemux/a.png'])).toEqual([link]);
});

it('prefers the joined path, and keeps to what exists', async () => {
  const rows = ['  aaaaaaaaaaaaaa src/lib', '  /tmux.ts'];
  expect(await linksOn(rows, 1, ['src/lib', 'src/lib/tmux.ts'])).toEqual(['src/lib/tmux.ts 18,1-10,2']);
  expect(await linksOn(rows, 1, ['src/lib'])).toEqual(['src/lib 18,1-24,1']);
});

it('leaves no listener on the window behind, which would keep the terminal in memory', () => {
  const listeners = new Set<unknown>();
  vi.stubGlobal('window', {
    addEventListener: (_: string, listener: unknown) => { listeners.add(listener); },
    removeEventListener: (_: string, listener: unknown) => { listeners.delete(listener); },
  });
  vi.stubGlobal('document', { removeEventListener: () => {} });
  const none = () => ({ dispose: () => {} });
  const links = attachTerminalFileLinks({ registerLinkProvider: none, onRender: none } as unknown as Terminal, {
    isEnabled: () => true, opensOnPlainClick: () => true, check: async () => new Map(), open: () => {}, onHover: () => {},
  });
  expect(listeners.size).toBe(1);
  links.dispose();
  expect(listeners.size).toBe(0);
});

it('does not join a short row', async () => {
  expect(await linksOn(['  src/lib', '  /tmux.ts'], 1, ['src/lib/tmux.ts'])).toEqual([]);
});

it('joins rows that tmux filled to the edge', async () => {
  expect(await linksOn(['x'.repeat(20) + ' src/lib/t', 'mux.ts'], 2, ['src/lib/tmux.ts'])).toEqual(['src/lib/tmux.ts 22,1-6,2']);
});
