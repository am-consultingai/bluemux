import { execFile as execFileCb, spawn } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { canOpenFiles } from '@/lib/editor-file-url';
import type { TEditorPreset } from '@/lib/editor-url';
import { raiseWindow } from '@/lib/raise-window';
import { createReadGate } from '@/lib/read-gate';
import type { IFileCheck, TOpenAction } from '@/types/open-file';

const execFile = promisify(execFileCb);
const readGuarded = createReadGate('files');

// WSL can be set up without the Windows folders in PATH
const EXPLORER = 'explorer.exe';
const EXPLORER_FALLBACK = '/mnt/c/Windows/explorer.exe';
const XDG_OPEN = 'xdg-open';
const COMMAND_TIMEOUT_MS = 10_000;

/**
 * The only types handed to their default app. Everything else is just shown in its folder: on Windows, opening a
 * script, a shortcut or an Office file with macros runs it, and what a terminal prints can't be trusted.
 */
const DOCUMENT_TYPES = new Set([
  'json', 'jsonl', 'yaml', 'yml', 'toml', 'pdf', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'csv', 'tsv', 'txt', 'md', 'log',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'html', 'htm',
]);

/** An editor shows these as text. */
const TEXT_TYPES = new Set([
  'txt', 'md', 'mdx', 'log', 'json', 'jsonl', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'env', 'xml', 'svg',
  'js', 'jsx', 'mjs', 'cjs', 'ts', 'tsx', 'mts', 'cts', 'vue', 'svelte', 'astro', 'css', 'scss', 'sass', 'less',
  'py', 'rb', 'php', 'go', 'rs', 'java', 'kt', 'kts', 'scala', 'c', 'h', 'cc', 'cpp', 'hpp', 'cs', 'swift', 'm', 'mm',
  'lua', 'pl', 'r', 'jl', 'ex', 'exs', 'erl', 'hs', 'clj', 'dart', 'zig', 'sql', 'graphql', 'proto', 'tf',
  'sh', 'bash', 'zsh', 'fish', 'ps1', 'bat', 'njk', 'ejs', 'hbs', 'diff', 'patch', 'lock', 'gradle', 'cmake',
]);
const TEXT_NAMES = new Set(['Dockerfile', 'Makefile', 'LICENSE', 'README', '.gitignore', '.dockerignore', '.editorconfig', '.npmrc', '.env']);

/**
 * Explorer splits its own arguments at commas, so `setup.exe,notes.pdf` could start `setup.exe`. Paths with anything
 * but these characters aren't handed to it.
 */
const SAFE_FOR_WINDOWS = /^(?:\/(?:[\p{L}\p{M}\p{N} \-_.()[\]+@~]*[\p{L}\p{M}\p{N}\-_()[\]+@~])?)+$/u;

const isWsl = os.release().toLowerCase().includes('microsoft');

export const hasDesktop = (): boolean =>
  process.platform === 'darwin' || isWsl || !!process.env.DISPLAY || !!process.env.WAYLAND_DISPLAY;

let distro: string | null = null;

/** Inside bluemux's own service WSL_DISTRO_NAME isn't set. */
export const getDistro = async (): Promise<string | null> => {
  if (!isWsl) return null;
  if (!distro) {
    const { stdout } = await execFile('wslpath', ['-w', '/'], { timeout: COMMAND_TIMEOUT_MS });
    distro = stdout.trim().match(/^\\\\[^\\]+\\([^\\]+)\\?$/)?.[1] ?? null;
  }
  return distro;
};

const getType = (file: string): string => path.extname(file).slice(1).toLowerCase();

export const isSafeForWindows = (file: string): boolean => SAFE_FOR_WINDOWS.test(file);

const WSL_PATH = /^\\{1,2}wsl(?:\.localhost|\$)\\([^\\]+)(\\.*)$/i;
const DRIVE_PATH = /^([A-Za-z]):[\\/](.*)$/;

/** The Linux path of a Windows one in this distribution or on a drive of this computer. Null for any other Windows path. */
const fromWindowsPath = async (printed: string): Promise<string | null> => {
  const inWsl = printed.match(WSL_PATH);
  if (inWsl) {
    const own = await getDistro().catch(() => null);
    return own?.toLowerCase() === inWsl[1].toLowerCase() ? inWsl[2].replaceAll('\\', '/') : null;
  }
  const onDrive = printed.match(DRIVE_PATH);
  return onDrive ? `/mnt/${onDrive[1].toLowerCase()}/${onDrive[2].replaceAll('\\', '/')}` : null;
};

const isWindowsPath = (printed: string): boolean => isWsl && (printed.startsWith('\\') || DRIVE_PATH.test(printed));

export const resolvePrintedPath = async (printed: string, folder: string): Promise<string | null> => {
  if (isWindowsPath(printed)) {
    const file = await fromWindowsPath(printed);
    return file && path.resolve(file);
  }
  if (printed === '~') return os.homedir();
  return path.resolve(folder, printed.startsWith('~/') ? path.join(os.homedir(), printed.slice(2)) : printed);
};

const decide = (realFile: string, isFolder: boolean, editor: TEditorPreset | undefined): TOpenAction => {
  const type = getType(realFile);
  const isText = !isFolder && (TEXT_TYPES.has(type) || TEXT_NAMES.has(path.basename(realFile)));
  // An editor address goes through the browser, not through Explorer
  if (isText && canOpenFiles(editor, isWsl)) return 'editor';
  if (isWsl && !isSafeForWindows(realFile)) return 'blocked';
  return !isFolder && DOCUMENT_TYPES.has(type) ? 'open' : 'show';
};

interface ICheckedFile {
  /** With links followed, because the type of the file they lead to counts. */
  realFile: string;
  isFolder: boolean;
  action: TOpenAction;
}

const checkFile = async (file: string | null, editor: TEditorPreset | undefined): Promise<ICheckedFile | null> => {
  // Looking there can contact another computer
  if (!file || file.startsWith('/net/')) return null;
  const realFile = await fs.realpath(file).catch(() => null);
  if (!realFile || realFile.startsWith('/net/')) return null;
  const stat = await fs.stat(realFile).catch(() => null);
  if (!stat || !(stat.isFile() || stat.isDirectory())) return null;
  return { realFile, isFolder: stat.isDirectory(), action: decide(realFile, stat.isDirectory(), editor) };
};

/** Those of the printed paths that exist. */
export const checkFiles = (printed: string[], folder: string, editor?: TEditorPreset): Promise<IFileCheck[]> =>
  readGuarded(async () => {
    const found: IFileCheck[] = [];
    for (const text of printed) {
      const checked = await checkFile(await resolvePrintedPath(text, folder), editor);
      if (checked) found.push({ path: text, action: checked.action });
    }
    return found;
  }, []);

const findExplorer = async (): Promise<string> => {
  for (const dir of (process.env.PATH ?? '').split(':')) {
    const file = path.join(dir, EXPLORER);
    if (dir.startsWith('/') && await fs.access(file).then(() => true, () => false)) return file;
  }
  return EXPLORER_FALLBACK;
};

/**
 * Folders are only ever shown, too: on a Mac, programs are folders, and Windows prefers `build.exe` when it is told
 * to open the folder `build` next to it.
 */
const buildCommand = async (file: string, isShownOnly: boolean, isFolder: boolean): Promise<[string, string[]]> => {
  if (process.platform === 'darwin') return ['open', isShownOnly ? ['-R', '--', file] : ['--', file]];
  if (isWsl) {
    const { stdout } = await execFile('wslpath', ['-w', file], { timeout: COMMAND_TIMEOUT_MS });
    const windowsPath = stdout.trim();
    return [await findExplorer(), [isShownOnly ? `/select,${windowsPath}` : windowsPath]];
  }
  return [XDG_OPEN, [isShownOnly && !isFolder ? path.dirname(file) : file]];
};

/** xdg-open can stay until the app is closed. */
const startDetached = (command: string, args: string[]): Promise<void> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { detached: true, stdio: 'ignore' });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });

const runCommand = async (command: string, args: string[]): Promise<void> => {
  if (command === XDG_OPEN) return startDetached(command, args);
  await execFile(command, args, { timeout: COMMAND_TIMEOUT_MS }).catch((err) => {
    // Explorer ends with 1 also when all went well
    if (path.basename(command) !== EXPLORER || typeof err.code !== 'number') throw err;
  });
};

/** Decides again what to do, whatever the page believed. Returns the file for the editor, or null when it is gone. */
export const openFile = async (
  printed: string,
  folder: string,
  editor?: TEditorPreset,
): Promise<{ action: TOpenAction; file: string } | null> => {
  const checked = await readGuarded(async () => checkFile(await resolvePrintedPath(printed, folder), editor), null);
  if (!checked) return null;
  const { realFile, isFolder, action } = checked;
  if (action === 'open' || action === 'show') {
    // Explorer shows the name of the folder, and most other programs the name of the file
    if (isWsl) raiseWindow(path.basename(action === 'show' ? path.dirname(realFile) : realFile, action === 'open' ? path.extname(realFile) : ''));
    await runCommand(...await buildCommand(realFile, action === 'show', isFolder));
  }
  return { action, file: realFile };
};
