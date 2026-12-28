import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { createReadStream } from 'fs';
import readline from 'readline';
import { getHistoryDataset } from './history-dataset';
import { toLocalDate } from './local-date';
import { shortenCwd } from './shorten-cwd';

const CODEX_SESSIONS_ROOT = path.join(os.homedir(), '.codex', 'sessions');

export interface ISessionData {
  provider: 'claude' | 'codex';
  project: string;
  start: string;
  msgCount: number;
  toolCount: number;
  firstMessage: string;
}

const extractSessionsForDate = async (targetDate: string): Promise<ISessionData[]> => {
  const { files } = await getHistoryDataset();
  const sessions: ISessionData[] = [];

  for (const { filePath, isSubagent, rows } of files) {
    if (isSubagent || !rows.some((row) => toLocalDate(row.time) === targetDate)) continue;
    const userMessages: { time: string; text: string }[] = [];
    const timestamps: string[] = [];
    let toolCount = 0;
    let cwd = '';

    try {
      const stream = createReadStream(filePath, { encoding: 'utf-8' });
      const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

      for await (const line of rl) {
        if (!line.trim()) continue;
        try {
          const entry = JSON.parse(line) as Record<string, unknown>;
          const ts = String(entry.timestamp ?? '');
          if (toLocalDate(ts) !== targetDate) continue;

          timestamps.push(ts);
          const type = String(entry.type ?? '');

          if (!cwd && typeof entry.cwd === 'string') {
            cwd = entry.cwd;
          }

          if (type === 'user') {
            const message = entry.message as Record<string, unknown> | undefined;
            if (!message) continue;
            const content = message.content;
            let text = '';

            if (typeof content === 'string') {
              text = content.slice(0, 300);
            } else if (Array.isArray(content)) {
              const texts: string[] = [];
              for (const c of content) {
                if (typeof c === 'object' && c !== null && (c as Record<string, unknown>).type === 'text') {
                  texts.push(String((c as Record<string, unknown>).text ?? '').slice(0, 300));
                }
              }
              text = texts.join(' | ');
            }

            if (text.includes('<command-message>')) {
              const match = text.match(/<command-name>\/([^<]+)<\/command-name>/);
              text = `[Command: ${match ? match[1] : 'unknown'}]`;
            }
            if (text.includes('<local-command-caveat>') || text.includes('<task-notification>')) {
              continue;
            }
            if (text.trim()) {
              userMessages.push({ time: ts.slice(11, 16), text: text.slice(0, 200) });
            }
          }

          if (type === 'assistant') {
            const message = entry.message as Record<string, unknown> | undefined;
            if (!message) continue;
            const content = message.content as unknown[];
            if (Array.isArray(content)) {
              toolCount += content.filter(
                (c) => typeof c === 'object' && c !== null && (c as Record<string, unknown>).type === 'tool_use',
              ).length;
            }
          }
        } catch {
          // skip malformed lines
        }
      }
    } catch {
      // file read error
    }

    if (timestamps.length > 0 && userMessages.length > 0) {
      const project = cwd ? shortenCwd(cwd) : path.basename(path.dirname(filePath));
      sessions.push({
        provider: 'claude',
        project,
        start: Math.min(...timestamps.map((t) => new Date(t).getTime())).toString(),
        msgCount: userMessages.length,
        toolCount,
        firstMessage: userMessages[0].text,
      });
    }
  }

  sessions.sort((a, b) => Number(a.start) - Number(b.start));
  return sessions;
};

const collectCodexJsonlFiles = async (dir = CODEX_SESSIONS_ROOT): Promise<string[]> => {
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const name of names) {
    const entryPath = path.join(dir, name);
    const stat = await fs.stat(entryPath).catch(() => null);
    if (stat?.isDirectory()) {
      files.push(...await collectCodexJsonlFiles(entryPath));
    } else if (stat?.isFile() && name.endsWith('.jsonl')) {
      files.push(entryPath);
    }
  }
  return files;
};

const extractCodexSessionsForDate = async (targetDate: string): Promise<ISessionData[]> => {
  const files = await collectCodexJsonlFiles();
  const sessions: ISessionData[] = [];

  for (const filePath of files) {
    const userMessages: { time: string; text: string }[] = [];
    const timestamps: string[] = [];
    let toolCount = 0;
    let cwd = '';

    try {
      const stream = createReadStream(filePath, { encoding: 'utf-8' });
      const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

      for await (const line of rl) {
        if (!line.trim()) continue;
        try {
          const entry = JSON.parse(line) as {
            timestamp?: string;
            type?: string;
            payload?: {
              type?: string;
              cwd?: string;
              message?: string;
            };
          };
          const ts = String(entry.timestamp ?? '');
          if (toLocalDate(ts) !== targetDate) continue;
          timestamps.push(ts);

          if (entry.type === 'session_meta' && typeof entry.payload?.cwd === 'string') {
            cwd = entry.payload.cwd;
            continue;
          }

          if (entry.type === 'event_msg' && entry.payload?.type === 'user_message') {
            const text = String(entry.payload.message ?? '').trim();
            if (text && !text.startsWith('<') && !text.startsWith('# AGENTS.md')) {
              userMessages.push({ time: ts.slice(11, 16), text: text.slice(0, 200) });
            }
            continue;
          }

          if (entry.type === 'response_item') {
            const itemType = entry.payload?.type;
            if (itemType === 'function_call' || itemType === 'custom_tool_call') {
              toolCount++;
            }
          }
        } catch {
          // skip malformed lines
        }
      }
    } catch {
      // file read error
    }

    if (timestamps.length > 0 && userMessages.length > 0) {
      sessions.push({
        provider: 'codex',
        project: cwd ? shortenCwd(cwd) : path.basename(path.dirname(filePath)),
        start: Math.min(...timestamps.map((t) => new Date(t).getTime())).toString(),
        msgCount: userMessages.length,
        toolCount,
        firstMessage: userMessages[0].text,
      });
    }
  }

  return sessions;
};

export const extractAllSessionsForDate = async (targetDate: string): Promise<ISessionData[]> => {
  const [claudeSessions, codexSessions] = await Promise.all([
    extractSessionsForDate(targetDate),
    extractCodexSessionsForDate(targetDate),
  ]);
  return [...claudeSessions, ...codexSessions]
    .sort((a, b) => Number(a.start) - Number(b.start));
};
