import { expect, it } from 'vitest';
import { findPathCandidates, pickPaths } from '@/lib/file-path-text';

/** The links in the text if these files exist. */
const links = (text: string, existing: string[]) =>
  pickPaths(findPathCandidates(text), (path) => existing.includes(path))
    .sort((a, b) => a.start - b.start)
    .map(({ path, line, column }) => [path, line, column].filter((x) => x !== undefined).join('|'));

it.each<[string, string[]]>([
  ['  Wrote /home/me/x/report.docx', ['/home/me/x/report.docx']],
  ['I saved it to ~/docs/plan.md.', ['~/docs/plan.md']],
  ['● Update(src/lib/tmux.ts)', ['src/lib/tmux.ts']],
  ['src/a.ts:42:7 - error TS2322: Type', ['src/a.ts|42|7']],
  ['src/a.ts:42: warning', ['src/a.ts|42']],
  ['at run (/home/me/p/src/x.js:10:5)', ['/home/me/p/src/x.js|10|5']],
  ['diff --git a/README.md b/README.md', ['a/README.md', 'b/README.md']],
  ['open "/home/me/My Files/a b.pdf" now', ['/home/me/My Files/a b.pdf']],
  ['see `src/a b.ts:3`', ['src/a b.ts|3']],
  ['../x/y ./run.sh', ['../x/y', './run.sh']],
  ['package.json, README.md, too', ['package.json', 'README.md']],
  ['/home/me/דוחות/סיכום.pdf', ['/home/me/דוחות/סיכום.pdf']],
  ['src/pages/[id]/index.tsx:9', ['src/pages/[id]/index.tsx|9']],
  ['x/report(1).pdf', ['x/report(1).pdf']],
  ['--out=dist/a.js', ['dist/a.js']],
  [String.raw`\\wsl.localhost\Ubuntu\home\me\a.png`, [String.raw`\\wsl.localhost\Ubuntu\home\me\a.png`]],
  [String.raw`see (\\wsl$\Ubuntu\home\me\x.md).`, [String.raw`\\wsl$\Ubuntu\home\me\x.md`]],
  [String.raw`\wsl.localhost\Ubuntu\home\a.ts:12`, [String.raw`\wsl.localhost\Ubuntu\home\a.ts|12`]],
  [String.raw`C:\Users\me\a.pdf, D:/x/b.txt:3:4`, [String.raw`C:\Users\me\a.pdf`, 'D:/x/b.txt|3|4']],
  [String.raw`"C:\My Files\a b.pdf"`, [String.raw`C:\My Files\a b.pdf`]],
  ['x "a/b c.ts:3\" src/d.ts:4', ['a/b c.ts|3', 'src/d.ts|4']],
])('%s', (text, expected) => {
  expect(links(text, expected.map((link) => link.split('|')[0]))).toEqual(expected);
});

it.each([
  'https://example.com/a/b.html', 'go to https://example.com/x.pdf:', '"https://example.com/x.pdf"',
  'version 1.2.3, 2026-12-28, 10/12/2026, 3.5', '50% done | a > b; echo', '// comment', '...',
  String.raw`\\server\share\a.pdf`, '//server/share/a.pdf', String.raw`"\\10.0.0.1\c$\x.txt"`, 'C: 12',
])('asks for nothing in: %s', (text) => {
  expect(findPathCandidates(text)).toEqual([]);
});

it('says where the path stands, and prefers the longest that exists', () => {
  const text = 'cp a/b.txt(old) x';
  const at = (existing: string[]) => pickPaths(findPathCandidates(text), (path) => existing.includes(path)).map(({ start, end }) => text.slice(start, end));
  expect(at(['a/b.txt', 'a/b.txt(old)'])).toEqual(['a/b.txt(old)']);
  expect(at(['a/b.txt'])).toEqual(['a/b.txt']);
});

it('is quick on long lines', () => {
  const start = performance.now();
  findPathCandidates(`${'a('.repeat(5_000)} ${'x/'.repeat(5_000)} ${'"/a '.repeat(5_000)} ${'a:1'.repeat(5_000)}`);
  expect(performance.now() - start).toBeLessThan(500);
});
