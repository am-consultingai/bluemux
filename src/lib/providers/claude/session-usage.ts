import { createReadStream } from 'fs';
import fs from 'fs/promises';
import { readUsageLine } from '@/lib/providers/claude/transcript-usage';
import type { IReplyUsage } from '@/lib/providers/claude/transcript-usage';
import type { ISessionUsage } from '@/types/context-usage';

const MAX_REMEMBERED = 20;
const CHUNK_SIZE = 1024 * 1024;
const NEWLINE = 10;

interface IProgress {
  inode: number;
  offset: number;
  /** Claude writes a reply in several lines with the same id, each with the usage so far. */
  replies: Map<string, IReplyUsage>;
  usage: ISessionUsage;
}

interface IUsageStore {
  progress: Map<string, IProgress>;
  reading: Promise<unknown>;
}

const g = globalThis as unknown as { __ptSessionUsage?: IUsageStore };
if (!g.__ptSessionUsage) g.__ptSessionUsage = { progress: new Map(), reading: Promise.resolve() };
const store = g.__ptSessionUsage;

const add = ({ replies, usage }: IProgress, line: Buffer): void => {
  const reply = readUsageLine(line);
  if (!reply || reply === 'compacted') return;
  const before = replies.get(reply.id);
  for (const key of ['input', 'cacheRead', 'output'] as const) usage[key] += reply[key] - (before?.[key] ?? 0);
  replies.set(reply.id, reply);
};

const readOn = async (transcript: string): Promise<ISessionUsage | null> => {
  const { ino, size } = await fs.stat(transcript);
  let progress = store.progress.get(transcript);
  if (!progress || progress.inode !== ino || progress.offset > size) {
    progress = { inode: ino, offset: 0, replies: new Map(), usage: { input: 0, cacheRead: 0, output: 0 } };
  }
  store.progress.delete(transcript);
  store.progress.set(transcript, progress);
  if (store.progress.size > MAX_REMEMBERED) store.progress.delete(store.progress.keys().next().value!);

  let parts: Buffer[] = [];
  const stream = createReadStream(transcript, { start: progress.offset, highWaterMark: CHUNK_SIZE });
  for await (const chunk of stream as AsyncIterable<Buffer>) {
    let start = 0;
    for (let end = chunk.indexOf(NEWLINE); end >= 0; end = chunk.indexOf(NEWLINE, start)) {
      const line = Buffer.concat([...parts, chunk.subarray(start, end)]);
      parts = [];
      add(progress, line);
      progress.offset += line.length + 1;
      start = end + 1;
    }
    if (start < chunk.length) parts.push(chunk.subarray(start));
  }
  return { ...progress.usage };
};

/** One transcript at a time, because they can be hundreds of megabytes long. */
export const readSessionUsage = (transcript: string): Promise<ISessionUsage | null> => {
  const result = store.reading.then(() => readOn(transcript)).catch(() => null);
  store.reading = result;
  return result;
};
