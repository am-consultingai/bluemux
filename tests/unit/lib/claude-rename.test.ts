import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A Claude whose prompt behaves like the real one, with a delay before it shows what was typed. */
const h = vi.hoisted(() => ({ prompt: '', shown: '', delay: 0, isCopyMode: false, cols: 110, sent: [] as string[], beforePaste: null as (() => void) | null }));
const show = () => { const { prompt } = h; setTimeout(() => { h.shown = prompt; }, h.delay); };
const type = (text: string) => {
  for (const char of text) {
    if (char === '\r') { h.sent.push(h.prompt); h.prompt = ''; } else h.prompt += char;
  }
  show();
};
const segments = (text: string) => [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);
const rule = '─'.repeat(40);

vi.mock('@/lib/tmux', () => ({
  getSessionSize: async () => ({ cols: h.cols, rows: 30 }),
  isInCopyMode: async () => h.isCopyMode,
  captureStyledScreen: async () => `${rule}\n❯ ${h.shown}\n${rule}\n`,
  pasteText: async (_: string, text: string) => { h.beforePaste?.(); type(text); },
  pressKey: async (_: string, key: string, times = 1) => {
    if (key === 'Enter') type('\r');
    else { h.prompt = segments(h.prompt).slice(0, -times).join(''); show(); }
  },
}));

const { toClaudeName, typeRename } = await import('@/lib/claude-rename');
const { passInput } = await import('@/lib/terminal-input-gate');
const userTypes = (text: string) => passInput('s', text, () => type(text));

beforeEach(() => {
  Object.assign(h, { prompt: '', shown: '', delay: 0, isCopyMode: false, cols: 110, sent: [], beforePaste: null });
});

describe('typeRename', () => {
  it('sends the command at an empty prompt, also on a slow screen', async () => {
    expect(await typeRename('s', 'my name')).toBe('sent');
    await new Promise((resolve) => setTimeout(resolve, 20));
    h.delay = 400;
    expect(await typeRename('s', 'other')).toBe('sent');
    expect(h.sent).toEqual(['/rename my name', '/rename other']);
  });

  it('types nothing while there is text, or while the user reads further up', async () => {
    h.prompt = h.shown = 'half typed';
    expect(await typeRename('s', 'x')).toBe('not-now');
    h.prompt = h.shown = '';
    h.isCopyMode = true;
    expect(await typeRename('s', 'x')).toBe('not-now');
    expect([h.prompt, h.sent]).toEqual(['', []]);
  });

  it('keeps what the user types meanwhile for afterwards, in order', async () => {
    h.delay = 100;
    const renaming = typeRename('s', 'x');
    await new Promise((resolve) => setTimeout(resolve, 60));
    for (const key of ['f', 'i', 'x', '\r']) userTypes(key);
    expect(await renaming).toBe('sent');
    expect(h.sent).toEqual(['/rename x', 'fix']);
  });

  it.each(['plain', "it's $(x)", 'שָׁלוֹם', '👨‍👩‍👧 fam', '日本語'])('takes %s out again when a key slipped in before it', async (name) => {
    h.beforePaste = () => type('h');
    const renaming = typeRename('s', name);
    await new Promise((resolve) => setTimeout(resolve, 100));
    for (const key of ['e', 'llo', '\r']) userTypes(key);
    expect(await renaming).toBe('removed');
    expect(h.sent).toEqual(['hello']);
  });

  it('passes held keys on also when something goes wrong', async () => {
    h.beforePaste = () => { userTypes('a'); throw new Error('tmux'); };
    await expect(typeRename('s', 'x')).rejects.toThrow('tmux');
    expect(h.prompt).toBe('a');
  });
});

it.each([
  ['  a\n b\t', 110, 'a b'],
  ['x'.repeat(150), 200, 'x'.repeat(100)],
  ['x'.repeat(150), 40, 'x'.repeat(28)],
  ['日本語日本語日本語日本語日本語', 32, '日本語日本語日本語日'],
  ['👨‍👩‍👧👨‍👩‍👧', 15, '👨‍👩‍👧'],
  ['   ', 110, ''],
  ['x', 0, ''],
])('makes a name of %j for %i columns', (name, cols, expected) => {
  expect(toClaudeName(name, cols)).toBe(expected);
});
