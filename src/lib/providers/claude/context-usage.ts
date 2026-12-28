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

interface IContextReading {
  tokens: number;
  model: string;
}

const findLastReading = (tail: Buffer): { reading: IContextReading | null; isDone: boolean } => {
  let end = tail.length;
  while (end > 0) {
    const start = tail.lastIndexOf(NEWLINE, end - 1) + 1;
    const usage = readUsageLine(tail.subarray(start, end));
    // Until the next reply nobody knows how much is left after compacting
    if (usage === 'compacted') return { reading: null, isDone: true };
    if (usage) return { reading: { tokens: usage.input + usage.cacheRead, model: usage.model }, isDone: true };
    end = start - 1;
  }
  return { reading: null, isDone: false };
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

const readCompactWindow = async (): Promise<number | null> => {
  try {
    const { autoCompactWindow } = JSON.parse(await fs.readFile(SETTINGS_FILE, 'utf-8')) as { autoCompactWindow?: unknown };
    const value = Number(autoCompactWindow);
    return value > 0 ? value : null;
  } catch {
    return null;
  }
};

export const getContextWindow = (model: string, tokens: number, reported?: number | null): number => {
  if (reported && reported >= tokens) return reported;
  return SMALL_WINDOW_MODELS.test(model) && tokens <= SMALL_WINDOW ? SMALL_WINDOW : LARGE_WINDOW;
};

export const readContextUsage = async (transcript: string, reportedWindow?: number | null): Promise<IContextUsage | null> => {
  const reading = await readContext(transcript);
  if (!reading) return null;
  const window = getContextWindow(reading.model, reading.tokens, reportedWindow);
  const compactsAt = await readCompactWindow();
  return { tokens: reading.tokens, window, ...(compactsAt && compactsAt < window ? { compactsAt } : {}) };
};
