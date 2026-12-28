import { expect, it } from 'vitest';
import { buildEditorFileUrl, canOpenFiles } from '@/lib/editor-file-url';

it.each([
  ['vscode', '/a/b.ts', {}, 'vscode://file/a/b.ts'],
  ['cursor', '/a/b.ts', { line: 3, column: 7 }, 'cursor://file/a/b.ts:3:7'],
  ['windsurf', '/a/b.ts', { line: 3 }, 'windsurf://file/a/b.ts:3'],
  ['vscode', '/a/b.ts', { distro: 'Ubuntu-E', line: 3 }, 'vscode://vscode-remote/wsl+Ubuntu-E/a/b.ts:3'],
  ['vscode', '/a/b.ts', { distro: 'Ubuntu-E' }, 'vscode://vscode-remote/wsl+Ubuntu-E/a/b.ts:1'],
  ['vscode', '/a/b.ts', { distro: 'Ubuntu-E', column: 4 }, 'vscode://vscode-remote/wsl+Ubuntu-E/a/b.ts:1'],
  ['zed', '/a/b.ts', { line: 3 }, 'zed://file/a/b.ts:3'],
  ['vscode', '/a b/#1?x=%20/דוח.ts', {}, 'vscode://file/a%20b/%231%3Fx%3D%2520/%D7%93%D7%95%D7%97.ts'],
  ['code-server', '/a/b.ts', {}, null],
  ['custom', '/a/b.ts', {}, null],
  ['vscode', 'a/b.ts', {}, null],
] as const)('%s %s %o', (editor, file, options, expected) => {
  expect(buildEditorFileUrl(editor, file, options)).toBe(expected);
});

it('knows which editors can open files', () => {
  expect([undefined, 'off', 'code-server', 'custom', 'vscode'].map((editor) => canOpenFiles(editor as never, false))).toEqual([false, false, false, false, true]);
});
