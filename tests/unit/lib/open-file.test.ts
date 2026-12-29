import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Nothing is really opened: every program is recorded instead of run. */
const h = vi.hoisted(() => ({ run: [] as [string, string[]][], fail: null as object | null, raised: [] as string[] }));
vi.mock('child_process', async (original) => ({
  ...(await original<typeof import('child_process')>()),
  spawn: (command: string, args: string[]) => {
    h.run.push([command, args]);
    return { once: (event: string, done: () => void) => { if (event === 'spawn') queueMicrotask(done); }, unref: () => {} };
  },
  execFile: (command: string, args: string[], _options: unknown, done: (err: unknown, out?: { stdout: string }) => void) => {
    if (command === 'wslpath') return done(null, { stdout: args[1] === '/' ? '\\\\wsl.localhost\\Ubuntu\\\n' : `\\\\wsl.localhost\\Ubuntu${args[1].replaceAll('/', '\\')}\n` });
    h.run.push([command, args]);
    return done(h.fail, { stdout: '' });
  },
}));

vi.mock('@/lib/raise-window', () => ({ raiseWindow: (name: string) => { h.raised.push(name); } }));

let dir: string;
let files: typeof import('@/lib/open-file');
const EXPLORER = '/mnt/c/Windows/explorer.exe';
const make = (name: string): string => {
  const file = path.join(dir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '');
  return file;
};
const windows = (file: string) => `\\\\wsl.localhost\\Ubuntu${file.replaceAll('/', '\\')}`;
const on = async (platform: NodeJS.Platform, release = '6.0.0') => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue(platform);
  vi.spyOn(os, 'release').mockReturnValue(release);
  vi.resetModules();
  files = await import('@/lib/open-file');
};

beforeEach(async () => {
  dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-open-')));
  h.run = [];
  h.raised = [];
  h.fail = null;
  vi.stubEnv('PATH', '/usr/bin');
  delete (globalThis as { __ptReadGates?: unknown }).__ptReadGates;
  await on('linux', '6.18.58.1-microsoft-standard-WSL2');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

const actionOf = async (name: string, editor?: Parameters<typeof files.checkFiles>[2]) =>
  (await files.checkFiles([name], dir, editor))[0]?.action ?? null;

describe('what a click does on Windows', () => {
  it.each(['a.pdf', 'A.PDF', 'b c.docx', 'x.y.xlsx', 'דוח.html', 'a (1).png', 'notes.md', 'x.csv', 'package.json', 'a.jsonl', 'b.yaml', 'b.yml', 'c.toml'])('opens %s', async (name) => {
    make(name);
    expect(await actionOf(name)).toBe('open');
    await files.openFile(name, dir);
    expect(h.run).toEqual([[EXPLORER, [windows(path.join(dir, name))]]]);
  });

  it.each([
    'a.exe', 'a.js', 'a.py', 'a.vbs', 'a.bat', 'a.cmd', 'a.ps1', 'a.lnk', 'a.url', 'a.msi', 'a.hta', 'a.docm', 'a.xlsm', 'a.jar', 'a.reg', 'a.scr',
    'a.svg', 'a.xml', 'a.rtf', 'a.mp4', 'a.m3u', 'a.zip', 'a.iso', 'a.chm', 'a.pdf.exe', 'pdf', '.pdf', 'a.unknown', 'a.code-workspace',
  ])('only shows %s', async (name) => {
    make(name);
    expect(await actionOf(name)).toBe('show');
    await files.openFile(name, dir);
    expect(h.run).toEqual([[EXPLORER, [`/select,${windows(path.join(dir, name))}`]]]);
  });

  it('brings the window to the front, by the name in its title', async () => {
    make('docs/plan v1.2.pdf');
    make('docs/run.sh');
    await files.openFile('docs/plan v1.2.pdf', dir);
    await files.openFile('docs/run.sh', dir);
    make('a,b/c.pdf');
    await files.openFile('a,b/c.pdf', dir);
    expect(h.raised).toEqual(['plan v1.2', 'docs']);
  });

  it('finds Windows paths in this distribution, and nothing elsewhere', async () => {
    const file = make('x/a.pdf');
    for (const printed of [windows(file), windows(file).slice(1), windows(file).replace('wsl.localhost', 'WSL$$').replace('Ubuntu', 'ubuntu')]) {
      expect(await actionOf(printed)).toBe('open');
    }
    expect(await actionOf(windows(file).replace('Ubuntu', 'Debian'))).toBe(null);
    expect(await actionOf('\\\\server\\share\\a.pdf')).toBe(null);
    expect(await files.resolvePrintedPath('C:\\Users\\me\\..\\a.pdf', dir)).toBe('/mnt/c/Users/a.pdf');
    expect(await files.resolvePrintedPath(windows('/net/host/a.pdf'), dir)).toBe('/net/host/a.pdf');
    expect(await actionOf(windows('/net/host/a.pdf'))).toBe(null);
  });

  it.each(['setup.exe,notes.pdf', 'a,b/c.pdf', 'a.pdf ', 'a.pdf.', 'a&b.pdf', 'a%PATH%.pdf', 'a"b.pdf', "a'b.pdf", 'a;b.pdf', 'a:b.pdf', 'a^b.pdf', 'a\nb.pdf', 'dir./a.pdf'])('hands nothing to Explorer for %j', async (name) => {
    make(name);
    expect(await actionOf(name)).toBe('blocked');
    expect(await files.openFile(name, dir)).toMatchObject({ action: 'blocked' });
    expect(h.run).toEqual([]);
  });

  it('looks at the file a link leads to', async () => {
    fs.symlinkSync(make('evil.exe'), path.join(dir, 'nice.pdf'));
    fs.symlinkSync(make('a,b.pdf'), path.join(dir, 'plain.pdf'));
    fs.symlinkSync(path.join(dir, 'loop'), path.join(dir, 'loop'));
    expect([await actionOf('nice.pdf'), await actionOf('plain.pdf'), await actionOf('loop')]).toEqual(['show', 'blocked', null]);
    await files.openFile('nice.pdf', dir);
    expect(h.run[0][1]).toEqual([`/select,${windows(path.join(dir, 'evil.exe'))}`]);
  });

  it('only shows a folder, because a program next to it can have its name', async () => {
    fs.mkdirSync(path.join(dir, 'build'));
    make('build.exe');
    await files.openFile('build/', dir);
    expect(h.run).toEqual([[EXPLORER, [`/select,${windows(path.join(dir, 'build'))}`]]]);
  });

  it('takes the exit status 1 of Explorer for what it is, but not that it is missing', async () => {
    make('a.pdf');
    h.fail = Object.assign(new Error('x'), { code: 1 });
    expect(await files.openFile('a.pdf', dir)).toMatchObject({ action: 'open' });
    h.fail = Object.assign(new Error('x'), { code: 'ENOENT' });
    await expect(files.openFile('a.pdf', dir)).rejects.toThrow();
  });
});

it('gives texts to an editor that can open files, whatever their name', async () => {
  make('a,b.ts');
  make('Makefile');
  make('a.docx');
  make('x.code-workspace');
  expect([await actionOf('a,b.ts', 'vscode'), await actionOf('Makefile', 'cursor'), await actionOf('a.docx', 'vscode'), await actionOf('x.code-workspace', 'vscode'), await actionOf('a,b.ts', 'code-server'), await actionOf('Makefile', 'zed')])
    .toEqual(['editor', 'editor', 'open', 'show', 'blocked', 'show']);
  await files.openFile('a,b.ts', dir, 'vscode');
  expect(h.run).toEqual([]);
});

it('finds paths from the folder of the shell and from home, and nothing else', async () => {
  vi.spyOn(os, 'homedir').mockReturnValue(dir);
  make('sub/a.pdf');
  const sub = path.join(dir, 'sub');
  const found = await files.checkFiles(['a.pdf', './a.pdf', '../sub/a.pdf', '~/sub/a.pdf', path.join(sub, 'a.pdf'), '~', 'b.pdf', 'sub/a.pdf', '/net/pc/a.pdf', '/dev/null'], sub);
  expect(found.map((file) => file.path)).toEqual(['a.pdf', './a.pdf', '../sub/a.pdf', '~/sub/a.pdf', path.join(sub, 'a.pdf'), '~']);
  expect(await files.openFile('b.pdf', sub)).toBeNull();
});

it('uses the programs of the other systems, with the path as one argument', async () => {
  const pdf = make('-a, b&c.pdf');
  const exe = make('x.sh');
  const app = path.join(dir, 'Evil.app');
  fs.mkdirSync(app);
  fs.symlinkSync(app, path.join(dir, 'docs'));
  await on('darwin');
  await files.openFile('-a, b&c.pdf', dir);
  await files.openFile('x.sh', dir);
  await files.openFile('docs', dir);
  await on('linux');
  await files.openFile('-a, b&c.pdf', dir);
  await files.openFile('x.sh', dir);
  expect(h.run).toEqual([['open', ['--', pdf]], ['open', ['-R', '--', exe]], ['open', ['-R', '--', app]], ['xdg-open', [pdf]], ['xdg-open', [dir]]]);
});
