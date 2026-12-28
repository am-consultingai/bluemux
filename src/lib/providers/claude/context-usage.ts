import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { readUsageLine } from '@/lib/providers/claude/transcript-usage';
import type { IContextUsage } from '@/types/context-usage';

// The last reply can be followed by tool results of several megabytes
const TAIL_SIZES = [128 * 1024, 1024 * 1024, 8 * 1024 * 1024];
const SETTINGS_FILE = path.join(os.homedir(), '.claude', 'settings.json');
const NEWLINE = 10;

const LARGE_WINDOW = 1_000_000;
const SMALL_WINDOW = 200_000;
// All others have the large one (models overview in the Claude docs, 2026-12-28)
const SMALL_WINDOW_MODELS = /claude-(3|(opus|sonnet)-4-(5|1|0|2\d{7})|(opus|sonnet)-4$|haiku-4)/;

// Claude's status line comes at about the same time as the reply
const REPORT_SLACK_MS = 10 * 60 * 1000;

interface IContextReading {
  tokens: number;
  model: string;
  time: number;
}

const findLastReading = (tail: Buffer): { reading: IContextReading | null; isDone: boolean } => {
  let reading: IContextReading | null = null;
  let end = tail.length;
  while (end > 0) {
    const start = tail.lastIndexOf(NEWLINE, end - 1) + 1;
    const usage = readUsageLine(tail.subarray(start, end));
    // Until the next reply nobody knows how much is left after compacting. A forked conversation starts with the
    // compaction and repeats older replies after it, so the times decide.
    if (usage?.kind === 'compaction' && (!reading || usage.time > reading.time)) return { reading: null, isDone: true };
    if (usage?.kind === 'reply' && !reading) {
      reading = { tokens: usage.input + usage.cacheRead, model: usage.model, time: usage.time };
    }
    end = start - 1;
  }
  return { reading, isDone: reading !== null };
};

export const readContext = async (transcript: string): Promise<IContextReading | null> => {
  let handle: fs.FileHandle | null = null;
  try {
    handle = await fs.open(transcript, 'r');
    const { size } = await handle.stat();
    for (const tailSize of TAIL_SIZES) {
      const length = Math.min(size, tailSize);
      const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, size - length);
      const { reading, isDone } = findLastReading(buffer.subarray(0, bytesRead));
      if (isDone || length === size) return reading;
    }
    return null;
  } catch {
    return null;
  } finally {
    await handle?.close();
  }
};

/** The same model has other names with a date, the 1M suffix, or on Bedrock and Vertex. */
const toModelName = (name: string): string =>
  name.toLowerCase().replace(/^.*?(claude-)/, '$1').replace(/\[1m\]$/, '').replace(/[-@]20\d{6}.*$/, '').replace(/-v\d+(:\d+)?$/, '');

const toLimit = (value: unknown): number | null => (Number(value) > 0 ? Number(value) : null);

/** Where Claude compacts by itself. `/autocompact` saves it per model, which goes before the general setting. */
const readCompactWindow = async (model: string): Promise<number | null> => {
  try {
    const settings = JSON.parse(await fs.readFile(SETTINGS_FILE, 'utf-8')) as {
      autoCompactWindow?: unknown;
      modelSettings?: Record<string, { autoCompactWindow?: unknown } | undefined>;
    };
    const name = toModelName(model);
    const forModel = Object.entries(settings.modelSettings ?? {}).find(([key]) => toModelName(key) === name)?.[1];
    return toLimit(forModel?.autoCompactWindow ?? settings.autoCompactWindow);
  } catch {
    return null;
  }
};

export interface IReportedWindow {
  size?: number;
  receivedAt?: number;
}

export const getContextWindow = ({ model, tokens, time }: IContextReading, reported?: IReportedWindow | null): number => {
  // An older report may be about another model
  const isRecent = (reported?.receivedAt ?? 0) >= time - REPORT_SLACK_MS;
  if (reported?.size && isRecent && reported.size >= tokens) return reported.size;
  return SMALL_WINDOW_MODELS.test(model) && tokens <= SMALL_WINDOW ? SMALL_WINDOW : LARGE_WINDOW;
};

export const readContextUsage = async (transcript: string, reported?: IReportedWindow | null): Promise<IContextUsage | null> => {
  const reading = await readContext(transcript);
  if (!reading) return null;
  const window = getContextWindow(reading, reported);
  const compactsAt = await readCompactWindow(reading.model);
  return { tokens: reading.tokens, window, ...(compactsAt && compactsAt < window ? { compactsAt } : {}) };
};
