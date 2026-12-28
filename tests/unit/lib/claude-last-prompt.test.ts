import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readLastPrompt } from '@/lib/providers/claude/last-prompt';

let file: string;
const user = (content: unknown, extra: object = {}) => ({ type: 'user', timestamp: '2026-12-01T10:00:00Z', message: { content }, ...extra });
const read = (entries: object[], since = 0) => {
  fs.writeFileSync(file, entries.map((e) => `${JSON.stringify(e)}\n`).join(''));
  return readLastPrompt(file, since);
};

beforeEach(() => {
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-prompt-')), 't.jsonl');
});
afterEach(() => fs.rmSync(path.dirname(file), { recursive: true, force: true }));

describe('readLastPrompt', () => {
  it('finds the prompt behind a file snapshot, tool results and a long reply', async () => {
    expect(await read([
      user('older'),
      user('fix it'),
      { type: 'file-history-snapshot' },
      { type: 'assistant', message: { content: 'x'.repeat(2 * 1024 * 1024) } },
      user([{ type: 'tool_result', content: 'x' }]),
    ])).toBe('fix it');
  });

  it.each([
    ['meta lines', user('Caveat', { isMeta: true })],
    ['compact summaries', user('This session is being continued', { isCompactSummary: true })],
    ['sub-agent prompts', user('do this', { isSidechain: true })],
    ['notices in tags', user('<task-notification>x</task-notification>')],
    ['interrupts', user([{ type: 'text', text: '[Request interrupted by user]' }])],
  ])('skips %s', async (_, entry) => {
    expect(await read([user('real'), entry])).toBe('real');
  });

  it('reads prompts with an image, and slash commands', async () => {
    expect(await read([user([{ type: 'image' }, { type: 'text', text: 'see this' }])])).toBe('see this');
    expect(await read([user('<command-message>review</command-message>\n<command-name>/review</command-name>\n<command-args>12</command-args>')])).toBe('/review 12');
  });

  it('does not return a prompt from before the turn', async () => {
    expect(await read([user('old')], Date.parse('2026-12-01T10:00:01Z'))).toBeNull();
    expect(await readLastPrompt('/nonexistent', 0)).toBeNull();
  });
});
