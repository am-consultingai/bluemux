import { expect, it } from 'vitest';
import { readPromptText } from '@/lib/claude-prompt-row';

// As Claude Code 2.1.358 draws it
const rule = `\x1b[38;5;244m${'─'.repeat(40)}`;
const screen = (prompt: string, { above = rule, below = rule, footer = '  auto mode on' } = {}) => ['answer', above, prompt, below, footer, ''].join('\n');

it.each([
  ['nothing', '\x1b[39m❯\xa0\x1b[7m \x1b[0m', ''],
  ['text', '\x1b[39m❯\xa0half typed\x1b[7m \x1b[0m', 'half typed'],
  ['the command', '\x1b[39m❯\xa0\x1b[38;5;153m/rename\x1b[39m my name\x1b[7m \x1b[0m', '/rename my name'],
  ['a suggestion', '\x1b[39m❯\xa0\x1b[7mT\x1b[0m\x1b[2mry "fix the tests"\x1b[0m', ''],
  ['a dim suggestion', '\x1b[39m❯\xa0\x1b[2mTry "fix the tests"\x1b[22m', ''],
  ['text with a dim completion', '\x1b[39m❯\xa0/re\x1b[2mname\x1b[22m', '/re'],
  ['colours whose numbers look like styles', '❯ \x1b[38;2;7;2;0mred\x1b[0m', 'red'],
  ['one letter under the cursor', '❯ \x1b[7mh\x1b[0m', 'h'],
])('reads %s', (_, row, expected) => {
  expect(readPromptText(screen(row))).toBe(expected);
});

it('reads it below a rule that carries the name', () => {
  expect(readPromptText(screen('❯ x', { above: `${'─'.repeat(20)} my name ─` }))).toBe('x');
});

it.each([
  ['a question', ['Do you want to proceed?', '❯ 1. Yes', '  2. No', ''].join('\n')],
  ['text of several rows', ['a', rule, '❯ one', '  two', rule].join('\n')],
  ['a shell', '❯ ls\nfile\n❯ '],
  ['an empty screen', ''],
])('sees no prompt in %s', (_, text) => {
  expect(readPromptText(text)).toBeNull();
});
