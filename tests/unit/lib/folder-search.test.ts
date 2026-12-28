import fs from 'fs';
import fsp from 'fs/promises';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let home: string;
let search: typeof import('@/lib/folder-search');
const make = (...names: string[]) => names.forEach((name) => fs.mkdirSync(path.join(home, name), { recursive: true }));

beforeEach(async () => {
  home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-folders-')));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  delete (globalThis as { __ptFolderReadGate?: unknown }).__ptFolderReadGate;
  vi.resetModules();
  search = await import('@/lib/folder-search');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('searchFolders', () => {
  beforeEach(() => {
    make('projects/api', 'projects/api-docs', 'projects/web', 'Pictures', 'program files', 'שלום', '.config', '.cache');
    fs.writeFileSync(path.join(home, 'projects/api.txt'), '');
    fs.symlinkSync(path.join(home, 'projects'), path.join(home, 'link'));
    fs.symlinkSync(path.join(home, 'projects/api.txt'), path.join(home, 'link-to-file'));
  });

  it.each<[string, boolean, string[], string | null]>([
    ['~/pro', false, ['program files', 'projects'], 'pro'],
    ['~/proj', false, ['projects'], 'projects'],
    ['~/projects', true, ['projects'], 'projects'],
    ['~/projects/', true, ['api', 'api-docs', 'web'], ''],
    ['~/projects/a', false, ['api', 'api-docs'], 'api'],
    ['projects/w', false, ['web'], 'web'],
    ['~/PIC', false, ['Pictures'], 'Pictures'],
    ['~/program f', false, ['program files'], 'program files'],
    ['~/ש', false, ['שלום'], 'שלום'],
    ['~/li', false, ['link'], 'link'],
    ['~/link/a', false, ['api', 'api-docs'], 'api'],
    ['~/.c', false, ['.cache', '.config'], '.c'],
    ['~/projects/api.txt', false, [], null],
    ['~/projects/..', true, [], null],
    ['~/nothing/', false, [], null],
    ['~root', false, [], null],
  ])('%s', async (text, exists, folders, completion) => {
    expect(await search.searchFolders(text)).toEqual({ exists, folders, hasMore: false, completion });
  });

  it('starts at home', async () => {
    for (const text of ['~', '~/', '']) {
      expect(await search.searchFolders(text)).toMatchObject({ exists: true, folders: ['link', 'Pictures', 'program files', 'projects', 'שלום'] });
    }
    expect((await search.searchFolders(`${home}/proj`)).folders).toEqual(['projects']);
  });

  it('prefers the exact case', async () => {
    make('pics');
    expect((await search.searchFolders('~/pic')).folders).toEqual(['pics']);
  });

  it('completes over all matches, not only the listed ones', async () => {
    for (let i = 0; i < 300; i++) make(`many/item-0${String(i).padStart(3, '0')}`);
    make('many/item-9');
    const result = await search.searchFolders('~/many/it');
    expect(result).toMatchObject({ hasMore: true, completion: 'item-' });
    expect(result.folders).toHaveLength(100);
  });
});

it('gives up on a dead drive without starting more reads, and recovers', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  let answer = () => {};
  const stat = vi.spyOn(fsp, 'stat').mockImplementationOnce(() => new Promise((_, reject) => { answer = () => reject(new Error('gone')); }));
  const first = search.searchFolders('/mnt/z/a');
  const waiting = search.searchFolders('~/');
  await vi.advanceTimersByTimeAsync(2000);
  expect(await first).toMatchObject({ isUnreachable: true });
  expect(await waiting).toMatchObject({ isUnreachable: true });
  for (let i = 0; i < 10; i++) expect(await search.searchFolders('~/')).toMatchObject({ isUnreachable: true });
  expect(await search.keepExistingFolders([home])).toEqual([]);
  expect(stat).toHaveBeenCalledOnce();
  answer();
  await vi.waitFor(async () => expect(await search.searchFolders('~/')).toMatchObject({ exists: true }));
});

it('answers requests that come at the same time one after the other', async () => {
  make('a', 'b');
  const results = await Promise.all(['~/a', '~/b', '~/c'].map((text) => search.searchFolders(text)));
  expect(results.map(({ exists }) => exists)).toEqual([true, true, false]);
});

it('knows one folder under all its names', () => {
  expect(['~/x', '~/x/', 'x', '~/y/../x', ` ${home}/x`].map(search.resolveFolder)).toEqual(Array(5).fill(`${home}/x`));
  expect([home, `${home}/x`, `${home}x`, '/etc'].map(search.abbreviateHome)).toEqual(['~', '~/x', `${home}x`, '/etc']);
});
