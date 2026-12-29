import fs from 'fs/promises';
import { INTERRUPT_PREFIX } from '@/lib/session-parser';

// A long turn can put megabytes between its prompt and the end of the transcript
const TAIL_SIZES = [128 * 1024, 1024 * 1024, 8 * 1024 * 1024];

interface ITranscriptEntry {
  type?: string;
  timestamp?: string;
  isMeta?: boolean;
  isSidechain?: boolean;
  isCompactSummary?: boolean;
  message?: { content?: string | { type?: string; text?: string }[] };
}

// Stored like a typed prompt, without anything else that tells them apart
const FROM_OTHER_CLAUDE = 'Another Claude session sent a message:';

const readText = (content: string | { type?: string; text?: string }[] | undefined): string => {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content) || content.some((block) => block.type === 'tool_result')) return '';
  return content.find((block) => block.type === 'text' && block.text)?.text ?? '';
};

/** Text in tags is written by Claude Code itself, except that a typed slash command is stored that way too. */
const toPrompt = (entry: ITranscriptEntry): string | null => {
  if (entry.type !== 'user' || entry.isMeta || entry.isSidechain || entry.isCompactSummary) return null;
  const text = readText(entry.message?.content).trim();
  const command = text.match(/<command-name>([^<]+)<\/command-name>/)?.[1].trim();
  if (command) {
    const args = text.match(/<command-args>([^<]+)<\/command-args>/)?.[1].trim();
    return args ? `${command} ${args}` : command;
  }
  return !text || ['<', INTERRUPT_PREFIX, FROM_OTHER_CLAUDE].some((start) => text.startsWith(start)) ? null : text;
};

const findPrompt = (lines: string[], since: number): { prompt: string | null; isDone: boolean } => {
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const entry = JSON.parse(lines[i]) as ITranscriptEntry;
      const time = entry.timestamp ? Date.parse(entry.timestamp) : NaN;
      if (time < since) return { prompt: null, isDone: true };
      const prompt = toPrompt(entry);
      if (prompt) return { prompt, isDone: true };
    } catch {
      // the first line of the tail is usually cut
    }
  }
  return { prompt: null, isDone: false };
};

/** The last thing the user typed at or after `since`, or null. */
export const readLastPrompt = async (jsonlPath: string, since: number): Promise<string | null> => {
  let handle: fs.FileHandle | null = null;
  try {
    handle = await fs.open(jsonlPath, 'r');
    const { size } = await handle.stat();
    for (const tailSize of TAIL_SIZES) {
      const length = Math.min(size, tailSize);
      const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, size - length);
      const lines = buffer.subarray(0, bytesRead).toString('utf-8').split('\n').filter((line) => line.trim());
      const { prompt, isDone } = findPrompt(lines, since);
      if (isDone || length === size) return prompt;
    }
    return null;
  } catch {
    return null;
  } finally {
    await handle?.close();
  }
};
