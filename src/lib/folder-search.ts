import type { Dirent } from 'fs';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import type { IFolderSearch } from '@/types/folder-search';

const MAX_LISTED = 100;
const READ_TIMEOUT_MS = 2_000;

const NOT_FOUND: IFolderSearch = { exists: false, folders: [], hasMore: false, completion: null };

interface IReadGate {
  active: Promise<unknown> | null;
  isHanging: boolean;
}

const g = globalThis as unknown as { __ptFolderReadGate?: IReadGate };
if (!g.__ptFolderReadGate) g.__ptFolderReadGate = { active: null, isHanging: false };
const gate = g.__ptFolderReadGate;

/**
 * One read at a time, and none while one hangs: a read on a dead network drive can't be cancelled, and Node has only
 * four threads for files. A few of them would keep the server from saving anything.
 */
const readGuarded = async <T>(read: () => Promise<T>, fallback: T): Promise<T> => {
  while (gate.active) {
    if (gate.isHanging) return fallback;
    await gate.active;
  }

  let giveUp: (value: T) => void;
  const timeout = new Promise<T>((resolve) => { giveUp = resolve; });
  const timer = setTimeout(() => {
    gate.isHanging = true;
    giveUp(fallback);
  }, READ_TIMEOUT_MS);
  const result = read().catch(() => fallback);
  const done = result.then(() => {
    clearTimeout(timer);
    gate.active = null;
    gate.isHanging = false;
  });
  gate.active = Promise.race([done, timeout]);
  return Promise.race([result, timeout]);
};

/** Like in a new terminal, everything but `~` and absolute paths counts from the home folder. */
export const expandPath = (text: string): string => {
  const typed = text.trimStart();
  if (typed === '~') return `${os.homedir()}/`;
  if (typed.startsWith('~/')) return os.homedir() + typed.slice(1);
  return typed.startsWith('/') ? typed : `${os.homedir()}/${typed}`;
};

export const resolveFolder = (text: string): string => path.resolve(expandPath(text));

export const abbreviateHome = (folder: string): string => {
  const home = os.homedir();
  if (folder === home) return '~';
  return folder.startsWith(`${home}/`) ? `~${folder.slice(home.length)}` : folder;
};

const isFolder = (target: string): Promise<boolean> =>
  fs.stat(target).then((stat) => stat.isDirectory(), () => false);

const findCommonBeginning = (names: string[]): string => {
  let length = names[0].length;
  for (const name of names) {
    let i = 0;
    while (i < length && name[i]?.toLowerCase() === names[0][i].toLowerCase()) i++;
    length = i;
  }
  return names[0].slice(0, length);
};

const findMatches = async (parent: string, beginning: string): Promise<string[]> => {
  if (beginning === '.' || beginning === '..') return [];
  const entries = await fs.readdir(parent, { withFileTypes: true }).catch(() => [] as Dirent[]);
  const candidates = entries.filter((entry) =>
    (entry.isDirectory() || entry.isSymbolicLink()) && entry.name.startsWith('.') === beginning.startsWith('.'));

  const matches = async (isMatch: (name: string) => boolean): Promise<string[]> => {
    const found: string[] = [];
    for (const entry of candidates) {
      if (!isMatch(entry.name)) continue;
      if (entry.isDirectory() || await isFolder(path.join(parent, entry.name))) found.push(entry.name);
    }
    return found;
  };
  const exact = await matches((name) => name.startsWith(beginning));
  return exact.length > 0 ? exact : matches((name) => name.toLowerCase().startsWith(beginning.toLowerCase()));
};

export const searchFolders = (text: string): Promise<IFolderSearch> => {
  const target = expandPath(text);
  const parent = target.slice(0, target.lastIndexOf('/') + 1);
  const beginning = target.slice(parent.length);

  return readGuarded<IFolderSearch>(async () => {
    const exists = await isFolder(target);
    const names = (await findMatches(parent, beginning)).sort((a, b) => a.localeCompare(b));
    return {
      exists,
      folders: names.slice(0, MAX_LISTED),
      hasMore: names.length > MAX_LISTED,
      completion: names.length > 0 ? findCommonBeginning(names) : null,
    };
  }, { ...NOT_FOUND, isUnreachable: true });
};

export const keepExistingFolders = async (folders: string[]): Promise<string[]> => {
  const existing: string[] = [];
  await readGuarded(async () => {
    for (const folder of folders) {
      if (await isFolder(folder)) existing.push(folder);
    }
  }, undefined);
  return [...existing];
};
