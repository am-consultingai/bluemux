import { expect, it } from 'vitest';
import { completeFolder, enterFolder, toFolderName } from '@/lib/folder-path-input';

const found = (folders: string[], completion: string | null, hasMore = false) => ({ exists: false, folders, completion, hasMore });

it.each([
  ['the only match, with a slash', '~/pro', found(['projects'], 'projects'), '~/projects/'],
  ['the common beginning of several', '~/pro', found(['project-a', 'project-b'], 'project-'), '~/project-'],
  ['nothing more to add', '~/project-', found(['project-a', 'project-b'], 'project-'), '~/project-'],
  ['no match', '~/x', found([], null), '~/x'],
  ['an empty beginning', '~/projects/', found(['a', 'b'], ''), '~/projects/'],
  ['the only folder inside', '~/projects/', found(['a'], 'a'), '~/projects/a/'],
  ['more matches than listed', '~/i', found(['item-1'], 'item-', true), '~/item-'],
  ['another case', '~/PRO', found(['projects'], 'projects'), '~/projects/'],
  ['the tilde alone', '~', found(['a'], 'a'), '~/a/'],
  ['a name without a path', 'pro', found(['projects'], 'projects'), 'projects/'],
  ['spaces', '~/my p', found(['my project'], 'my project'), '~/my project/'],
])('Tab: %s', (_, text, result, expected) => {
  expect(completeFolder(text, result)).toBe(expected);
});

it('replaces what was typed when a folder is chosen', () => {
  expect([enterFolder('~/pro', 'projects'), enterFolder('~/projects/', 'api'), enterFolder('/', 'etc')]).toEqual(['~/projects/', '~/projects/api/', '/etc/']);
});

it.each([
  ['~/', ''], ['~', ''], ['', ''], ['/', ''], ['~/projects/..', ''], ['~/projects/', 'projects'], ['~/projects/blu', 'blu'], ['/srv/my app/ ', 'my app'],
])('names %j after its last folder: %j', (text, name) => {
  expect(toFolderName(text)).toBe(name);
});
