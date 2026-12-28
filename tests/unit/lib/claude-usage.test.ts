import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let home: string;
let file: string;
let context: typeof import('@/lib/providers/claude/context-usage');
let session: typeof import('@/lib/providers/claude/session-usage');

let clock = 0;
const at = (seconds: number) => new Date(Date.UTC(2026, 0, 1) + seconds * 1000).toISOString();

const reply = (id: string, input: number, extra: { write?: number; read?: number; out?: number; model?: string; side?: boolean; at?: number } = {}) =>
  `${JSON.stringify({ type: 'assistant', timestamp: at(extra.at ?? ++clock), isSidechain: extra.side ?? false, message: { id, model: extra.model ?? 'claude-opus-5-6', usage: { input_tokens: input, cache_creation_input_tokens: extra.write ?? 0, cache_read_input_tokens: extra.read ?? 0, output_tokens: extra.out ?? 0 } } })}\n`;
const compacted = (time = ++clock) => `${JSON.stringify({ type: 'system', subtype: 'compact_boundary', timestamp: at(time), compactMetadata: { postTokens: 24_000 } })}\n`;
const toolResult = (size: number) => `${JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: 'x"usage"'.repeat(size / 8) }] } })}\n`;
const append = (...lines: string[]) => fs.appendFileSync(file, lines.join(''));

beforeEach(async () => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-usage-'));
  file = path.join(home, 'a.jsonl');
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  delete (globalThis as { __ptSessionUsage?: unknown }).__ptSessionUsage;
  vi.resetModules();
  context = await import('@/lib/providers/claude/context-usage');
  session = await import('@/lib/providers/claude/session-usage');
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('the context', () => {
  it('is what the last reply read, whatever comes after it', async () => {
    append(reply('a', 1), reply('b', 3, { write: 2000, read: 300_000, out: 500 }), toolResult(3 * 1024 * 1024), reply('s', 9, { side: true }), reply('x', 0, { model: '<synthetic>' }), '{"type":"assist');
    expect(await context.readContextUsage(file)).toEqual({ tokens: 302_003, window: 1_000_000 });
  });

  it('is unknown between compacting and the next reply', async () => {
    append(reply('a', 900_000), compacted());
    expect(await context.readContextUsage(file)).toBeNull();
    append(reply('b', 75_000));
    expect(await context.readContextUsage(file)).toMatchObject({ tokens: 75_000 });
  });

  it('is unknown without a reply or a file', async () => {
    expect(await context.readContextUsage(file)).toBeNull();
    append(toolResult(100));
    expect(await context.readContextUsage(file)).toBeNull();
  });

  it.each([
    ['claude-opus-5-6', 10, undefined, 1_000_000],
    ['claude-sonnet-4-6', 10, undefined, 1_000_000],
    ['claude-something-new', 10, undefined, 1_000_000],
    ['claude-haiku-4-5-20251001', 10, undefined, 200_000],
    ['claude-opus-4-5-20251101', 10, undefined, 200_000],
    ['claude-sonnet-4-20250514', 10, undefined, 200_000],
    ['claude-opus-4-1-20250805', 10, undefined, 200_000],
    ['claude-sonnet-4-5-20250929', 250_000, undefined, 1_000_000],
    ['claude-opus-5-6', 10, 200_000, 200_000],
    ['claude-opus-5-6', 300_000, 200_000, 1_000_000],
  ])('%s with %i tokens, reported %s: %i', (model, tokens, reported, expected) => {
    expect(context.getContextWindow({ model, tokens, time: 5 }, reported ? { size: reported, receivedAt: 5 } : null)).toBe(expected);
  });

  it('does not trust a window size reported long before', () => {
    const hour = 3_600_000;
    expect(context.getContextWindow({ model: 'claude-opus-5-6', tokens: 10, time: 2 * hour }, { size: 200_000, receivedAt: hour })).toBe(1_000_000);
  });

  it('is unknown in a fork that starts with a compaction and repeats older replies', async () => {
    append(compacted(500), reply('old', 930_000, { at: 400 }));
    expect(await context.readContextUsage(file)).toBeNull();
    append(reply('new', 60_000, { at: 600 }));
    expect(await context.readContextUsage(file)).toMatchObject({ tokens: 60_000 });
  });

  it.each([
    ['per model', { autoCompactWindow: 700_000, modelSettings: { 'claude-opus-5-6': { autoCompactWindow: 300_000 } } }, 300_000],
    ['per model under another name', { modelSettings: { 'us.anthropic.claude-opus-5-6[1m]': { autoCompactWindow: 300_000 } } }, 300_000],
    ['for another model', { modelSettings: { 'claude-opus-5': { autoCompactWindow: 300_000 } } }, undefined],
    ['"auto" for the model', { autoCompactWindow: 300_000, modelSettings: { 'claude-opus-5-6': { autoCompactWindow: 'auto' } } }, undefined],
    ['the whole window for the model', { autoCompactWindow: 300_000, modelSettings: { 'claude-opus-5-6': { autoCompactWindow: 1_000_000 } } }, undefined],
    ['nothing for the model', { autoCompactWindow: 300_000, modelSettings: { 'claude-opus-5-6': {} } }, 300_000],
  ])('knows the limit set %s', async (_, settings, expected) => {
    append(reply('a', 280_000));
    fs.mkdirSync(path.join(home, '.claude'));
    fs.writeFileSync(path.join(home, '.claude/settings.json'), JSON.stringify(settings));
    expect((await context.readContextUsage(file))?.compactsAt).toBe(expected);
  });

  it('says where Claude compacts if that is below the window', async () => {
    append(reply('a', 100_000));
    fs.mkdirSync(path.join(home, '.claude'));
    const set = (value: unknown) => fs.writeFileSync(path.join(home, '.claude/settings.json'), JSON.stringify({ autoCompactWindow: value }));
    set(400_000);
    expect(await context.readContextUsage(file)).toMatchObject({ compactsAt: 400_000 });
    set(2_000_000);
    expect(await context.readContextUsage(file)).not.toHaveProperty('compactsAt');
    set('nonsense');
    expect(await context.readContextUsage(file)).not.toHaveProperty('compactsAt');
  });
});

describe('the tokens of a session', () => {
  it('counts each reply once, with its last usage, and cache writes as input', async () => {
    append(reply('a', 1, { write: 100, read: 5, out: 1 }), reply('a', 1, { write: 100, read: 5, out: 40 }), toolResult(1000), compacted(), reply('b', 2, { read: 1000, out: 2 }), reply('a', 1, { write: 100, read: 5, out: 50 }));
    expect(await session.readSessionUsage(file)).toEqual({ input: 103, cacheRead: 1005, output: 52 });
  });

  it('reads on where it stopped, also in the middle of a line', async () => {
    const line = reply('b', 10, { out: 7 });
    append(reply('a', 1), line.slice(0, 40));
    expect(await session.readSessionUsage(file)).toMatchObject({ input: 1 });
    append(line.slice(40), reply('a', 1, { out: 3 }));
    expect(await session.readSessionUsage(file)).toEqual({ input: 11, cacheRead: 0, output: 10 });
  });

  it('starts again when the file was replaced', async () => {
    append(reply('a', 100), reply('b', 100));
    await session.readSessionUsage(file);
    fs.writeFileSync(file, reply('c', 5));
    expect(await session.readSessionUsage(file)).toMatchObject({ input: 5 });
  });

  it('answers several requests, also for a file that is gone', async () => {
    append(reply('a', 100));
    expect(await Promise.all([session.readSessionUsage(file), session.readSessionUsage('/gone'), session.readSessionUsage(file)]))
      .toEqual([expect.objectContaining({ input: 100 }), null, expect.objectContaining({ input: 100 })]);
  });

  it('handles lines longer than a piece', async () => {
    append(toolResult(5 * 1024 * 1024), reply('a', 7), toolResult(3 * 1024 * 1024));
    expect(await session.readSessionUsage(file)).toMatchObject({ input: 7 });
  });
});
