import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let home: string;
let historyPath: string;
const readRanges: { filePath: string; start: number }[] = [];

vi.mock('fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs')>();
  const createReadStream = (filePath: string, options: { start: number }) => {
    readRanges.push({ filePath, start: options.start });
    return actual.createReadStream(filePath, options);
  };
  return { ...actual, createReadStream, default: { ...actual, createReadStream } };
});

const line = (id: string, extra: object = {}) =>
  `${JSON.stringify({ type: 'user', uuid: id, sessionId: 's', timestamp: '2026-12-01T10:00:00Z', ...extra })}\n`;

const uuids = async () => {
  vi.resetModules();
  readRanges.length = 0;
  const { getHistorySnapshot } = await import('@/lib/stats/history-index');
  const { files } = await getHistorySnapshot();
  return files.flatMap((file) => file.rows.map((row) => row.uuid));
};

const indexDir = () => path.join(home, '.bluemux/stats/index');
const recordPath = () => path.join(indexDir(), fs.readdirSync(indexDir())[0]);

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-index-'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  historyPath = path.join(home, '.claude/projects/p/s.jsonl');
  fs.mkdirSync(path.dirname(historyPath), { recursive: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('getHistorySnapshot', () => {
  it('does not read an unchanged file again', async () => {
    fs.writeFileSync(historyPath, line('a'));
    expect(await uuids()).toEqual(['a']);
    expect(readRanges).toHaveLength(1);
    expect(await uuids()).toEqual(['a']);
    expect(readRanges).toEqual([]);
  });

  it('reads only what was appended', async () => {
    fs.writeFileSync(historyPath, line('a'));
    await uuids();
    const { size } = fs.statSync(historyPath);
    fs.appendFileSync(historyPath, line('b'));
    expect(await uuids()).toEqual(['a', 'b']);
    expect(readRanges).toEqual([{ filePath: historyPath, start: size }]);
  });

  it('does not count a reply again when its next line is appended later', async () => {
    const reply = (uuid: string) => line(uuid, { type: 'assistant', message: { id: 'm', model: 'claude-opus-5-6', usage: { input_tokens: 1 } } });
    fs.writeFileSync(historyPath, reply('a'));
    await uuids();
    fs.appendFileSync(historyPath, reply('b'));
    await uuids();
    const { getHistorySnapshot } = await import('@/lib/stats/history-index');
    expect((await getHistorySnapshot()).files[0].rows.map((row) => row.usage?.input)).toEqual([1, undefined]);
  });

  it('waits for an unfinished last line', async () => {
    const second = line('b');
    fs.writeFileSync(historyPath, line('a') + second.slice(0, 20));
    expect(await uuids()).toEqual(['a']);
    fs.appendFileSync(historyPath, second.slice(20));
    expect(await uuids()).toEqual(['a', 'b']);
  });

  it.each([
    ['truncated', line('b').slice(0, -1).replace('"s"', '""') + '\n'],
    ['rewritten with the same size', line('b')],
    ['rewritten with a bigger size', line('b') + line('c')],
  ])('reads a %s file again from the start', async (_, content) => {
    fs.writeFileSync(historyPath, line('a'));
    await uuids();
    fs.writeFileSync(historyPath, content);
    fs.utimesSync(historyPath, new Date(), new Date(Date.now() + 5000));
    expect(await uuids()).toEqual(content.includes('"c"') ? ['b', 'c'] : ['b']);
  });

  it('keeps the rows of a deleted file', async () => {
    fs.writeFileSync(historyPath, line('a'));
    await uuids();
    fs.rmSync(historyPath);
    expect(await uuids()).toEqual(['a']);
  });

  it('rebuilds a damaged record', async () => {
    fs.writeFileSync(historyPath, line('a'));
    await uuids();
    fs.writeFileSync(recordPath(), '{"version":1,');
    expect(await uuids()).toEqual(['a']);
  });

  it('leaves a record of another version alone when its history file is gone', async () => {
    fs.writeFileSync(historyPath, line('a'));
    await uuids();
    fs.writeFileSync(recordPath(), JSON.stringify({ version: 0, filePath: historyPath }));
    fs.rmSync(historyPath);
    expect(await uuids()).toEqual([]);
    expect(JSON.parse(fs.readFileSync(recordPath(), 'utf-8')).version).toBe(0);
  });

  it('reads lines longer than a chunk with multi-byte text across chunk borders', async () => {
    fs.writeFileSync(historyPath, line('é', { message: { content: '한'.repeat(1024 * 1024) } }) + line('b'));
    expect(await uuids()).toEqual(['é', 'b']);
  });

  it('skips malformed lines and other entry types', async () => {
    fs.writeFileSync(historyPath, `{"type":"user"\n${JSON.stringify({ type: 'progress', data: 'assistant' })}\n${line('a')}`);
    expect(await uuids()).toEqual(['a']);
  });

  it('shares one scan between simultaneous callers', async () => {
    fs.writeFileSync(historyPath, line('a'));
    vi.resetModules();
    readRanges.length = 0;
    const { getHistorySnapshot } = await import('@/lib/stats/history-index');
    const [first, second] = await Promise.all([getHistorySnapshot(), getHistorySnapshot()]);
    expect(first).toBe(second);
    expect(readRanges).toHaveLength(1);
  });
});
