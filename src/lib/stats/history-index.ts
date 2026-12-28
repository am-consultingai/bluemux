import fs from 'fs/promises';
import { createReadStream } from 'fs';
import type { Stats } from 'fs';
import path from 'path';
import os from 'os';
import { createHash } from 'crypto';
import { runWithConcurrency } from './run-with-concurrency';
import { reportStatsWarning } from './warnings';

/**
 * Bump when the stored shape changes. Records whose history file is gone can't be read again, so a bump
 * must also convert those from the previous version.
 */
const INDEX_VERSION = 1;
const STATS_DIR = path.join(os.homedir(), '.bluemux', 'stats');
const INDEX_DIR = path.join(STATS_DIR, 'index');
const PROJECTS_DIR = path.join(os.homedir(), '.claude', 'projects');
const CONCURRENCY_LIMIT = 8;
const READ_CHUNK_BYTES = 1024 * 1024;
const FINGERPRINT_BYTES = 4096;
const REFRESH_REUSE_MS = 5_000;
const NEWLINE = 0x0a;

export interface IHistoryUsage {
  id: string | null;
  model: string;
  speed: string | null;
  inferenceGeo: string | null;
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
  cacheCreation5m: number;
  cacheCreation1h: number;
}

/** One user or assistant line of a history file, without its text. */
export interface IHistoryRow {
  time: number;
  kind: 'user' | 'assistant';
  uuid: string | null;
  sessionId: string;
  isForkedCopy: boolean;
  toolCalls: number;
  /** Set on the first line of a reply only, because every line of a reply repeats its usage. */
  usage: IHistoryUsage | null;
}

export interface IHistoryFile {
  filePath: string;
  isSubagent: boolean;
  cwd: string;
  size: number;
  mtimeMs: number;
  ino: number;
  /** Bytes consumed so far: the end of the last complete line. */
  offset: number;
  /** Hash of the bytes just before the offset, to tell an appended file from a rewritten one. */
  fingerprint: string;
  rows: IHistoryRow[];
}

// --- Storage: rows as arrays, with repeated strings stored once per file ---

type TStoredUsage = [string | null, number, string | null, string | null, number, number, number, number, number, number];
type TStoredRow = [number, 0 | 1, string | null, number, 0 | 1, number, TStoredUsage | 0];

interface IStoredHistoryFile extends Omit<IHistoryFile, 'rows'> {
  version: number;
  strings: string[];
  rows: TStoredRow[];
}

const serialize = (file: IHistoryFile): string => {
  const strings: string[] = [];
  const positions = new Map<string, number>();
  const intern = (value: string): number => {
    let position = positions.get(value);
    if (position === undefined) {
      position = strings.push(value) - 1;
      positions.set(value, position);
    }
    return position;
  };

  const rows = file.rows.map(({ time, kind, uuid, sessionId, isForkedCopy, toolCalls, usage: u }): TStoredRow => [
    time,
    kind === 'user' ? 0 : 1,
    uuid,
    intern(sessionId),
    isForkedCopy ? 1 : 0,
    toolCalls,
    u ? [
      u.id, intern(u.model), u.speed, u.inferenceGeo,
      u.input, u.output, u.cacheRead, u.cacheCreation, u.cacheCreation5m, u.cacheCreation1h,
    ] : 0,
  ]);
  return JSON.stringify({ ...file, version: INDEX_VERSION, strings, rows } satisfies IStoredHistoryFile);
};

const deserialize = (content: string): IHistoryFile | null => {
  const { version, strings, rows, ...file } = JSON.parse(content) as IStoredHistoryFile;
  if (version !== INDEX_VERSION) return null;
  return {
    ...file,
    rows: rows.map(([time, kind, uuid, sessionId, isForkedCopy, toolCalls, u]) => ({
      time,
      kind: kind === 0 ? 'user' : 'assistant',
      uuid,
      sessionId: strings[sessionId],
      isForkedCopy: isForkedCopy === 1,
      toolCalls,
      usage: u === 0 ? null : {
        id: u[0], model: strings[u[1]], speed: u[2], inferenceGeo: u[3],
        input: u[4], output: u[5], cacheRead: u[6], cacheCreation: u[7], cacheCreation5m: u[8], cacheCreation1h: u[9],
      },
    })),
  };
};

export const writeFileAtomically = async (filePath: string, content: string): Promise<void> => {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  await fs.writeFile(temporaryPath, content, 'utf-8');
  await fs.rename(temporaryPath, filePath);
};

const recordPathFor = (historyPath: string): string =>
  path.join(INDEX_DIR, `${createHash('sha1').update(historyPath).digest('hex')}.json`);

const saveRecord = async (file: IHistoryFile): Promise<void> => {
  try {
    await writeFileAtomically(recordPathFor(file.filePath), serialize(file));
  } catch (err) {
    reportStatsWarning('stats index write failed', { err: String(err), filePath: file.filePath });
  }
};

const loadRecords = async (): Promise<Map<string, IHistoryFile>> => {
  const names = (await fs.readdir(INDEX_DIR).catch(() => [] as string[])).filter((name) => name.endsWith('.json'));
  const records = new Map<string, IHistoryFile>();
  await runWithConcurrency(names.map((name) => async () => {
    try {
      const file = deserialize(await fs.readFile(path.join(INDEX_DIR, name), 'utf-8'));
      if (file) records.set(file.filePath, file);
    } catch {
      // A damaged record is read again from its history file
    }
  }), CONCURRENCY_LIMIT);
  return records;
};

// --- Finding history files ---

const AGENT_FILE_RE = /(?:^|[\\/])agent-[^\\/]*\.jsonl$/;

interface IHistoryListing {
  sources: { filePath: string; isSubagent: boolean }[];
  /** False when a folder couldn't be read, so that a missing file doesn't mean a deleted one. */
  isComplete: boolean;
}

const isMissing = (err: unknown): boolean =>
  ['ENOENT', 'ENOTDIR'].includes((err as NodeJS.ErrnoException).code ?? '');

const listHistoryFiles = async (): Promise<IHistoryListing> => {
  let isComplete = true;
  const list = async (dir: string, recursive: boolean): Promise<string[]> => {
    try {
      return await fs.readdir(dir, { recursive });
    } catch (err) {
      if (!isMissing(err)) {
        isComplete = false;
        reportStatsWarning('history folder could not be read', { err: String(err), dir });
      }
      return [];
    }
  };

  const projectDirs = await list(PROJECTS_DIR, false);
  const perProject = await Promise.all(projectDirs.map(async (dir) => {
    const projectPath = path.join(PROJECTS_DIR, dir);
    // Listed separately, so that an unreadable subfolder doesn't hide the conversations next to it
    const [names, nestedNames] = await Promise.all([list(projectPath, false), list(projectPath, true)]);
    const conversations = names.filter((name) => name.endsWith('.jsonl') && !AGENT_FILE_RE.test(name));
    const subagents = nestedNames.filter((name) => AGENT_FILE_RE.test(name));
    return [
      ...conversations.map((name) => ({ filePath: path.join(projectPath, name), isSubagent: false })),
      ...subagents.map((name) => ({ filePath: path.join(projectPath, name), isSubagent: true })),
    ];
  }));
  return { sources: perProject.flat(), isComplete };
};

// --- Reading ---

/** Calls onLine for every complete line after start and returns where the last of them ended. */
const readCompleteLines = async (
  filePath: string,
  start: number,
  onLine: (line: Buffer) => void,
): Promise<number> => {
  let offset = start;
  let pending: Buffer[] = [];
  const stream = createReadStream(filePath, { start, highWaterMark: READ_CHUNK_BYTES });
  for await (const data of stream) {
    const chunk = data as Buffer;
    let from = 0;
    let end = chunk.indexOf(NEWLINE, from);
    while (end !== -1) {
      const part = chunk.subarray(from, end);
      const line = pending.length > 0 ? Buffer.concat([...pending, part]) : part;
      pending = [];
      offset += line.length + 1;
      onLine(line);
      from = end + 1;
      end = chunk.indexOf(NEWLINE, from);
    }
    if (from < chunk.length) pending.push(chunk.subarray(from));
  }
  return offset;
};

const readFingerprint = async (filePath: string, offset: number): Promise<string> => {
  const length = Math.min(offset, FINGERPRINT_BYTES);
  const handle = await fs.open(filePath, 'r');
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, offset - length);
    return createHash('sha1').update(buffer.subarray(0, bytesRead)).digest('hex');
  } finally {
    await handle.close();
  }
};

const asString = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);

const parseUsage = (message: Record<string, unknown>, uuid: string | null): IHistoryUsage | null => {
  const model = asString(message.model);
  const usage = message.usage as Record<string, unknown> | undefined;
  if (!model || model.startsWith('<') || !usage) return null;

  const split = usage.cache_creation as Record<string, unknown> | undefined;
  const cacheCreation = Number(usage.cache_creation_input_tokens ?? 0);
  const cacheCreation1h = Number(split?.ephemeral_1h_input_tokens ?? 0);
  return {
    id: asString(message.id) ?? uuid,
    model,
    speed: asString(usage.speed),
    inferenceGeo: asString(usage.inference_geo),
    input: Number(usage.input_tokens ?? 0),
    output: Number(usage.output_tokens ?? 0),
    cacheRead: Number(usage.cache_read_input_tokens ?? 0),
    cacheCreation,
    cacheCreation5m: split?.ephemeral_5m_input_tokens != null
      ? Number(split.ephemeral_5m_input_tokens)
      : Math.max(0, cacheCreation - cacheCreation1h),
    cacheCreation1h,
  };
};

const countToolCalls = (content: unknown): number =>
  Array.isArray(content) ? content.filter((block) => block?.type === 'tool_use').length : 0;

const parseRow = (entry: Record<string, unknown>, countedReplies: Set<string>): IHistoryRow | null => {
  const { type: kind } = entry;
  if (kind !== 'user' && kind !== 'assistant') return null;
  const time = Date.parse(String(entry.timestamp ?? ''));
  if (Number.isNaN(time)) return null;

  const uuid = asString(entry.uuid);
  const message = (entry.message ?? {}) as Record<string, unknown>;
  let usage = kind === 'assistant' ? parseUsage(message, uuid) : null;
  if (usage?.id) {
    if (countedReplies.has(usage.id)) usage = null;
    else countedReplies.add(usage.id);
  }

  return {
    time,
    kind,
    uuid,
    sessionId: asString(entry.sessionId) ?? '',
    isForkedCopy: entry.forkedFrom != null,
    toolCalls: kind === 'assistant' ? countToolCalls(message.content) : 0,
    usage,
  };
};

const isAppendedTo = async (known: IHistoryFile, stat: Stats): Promise<boolean> =>
  stat.ino === known.ino
  && stat.size >= known.offset
  && await readFingerprint(known.filePath, known.offset) === known.fingerprint;

const readHistoryFile = async (
  { filePath, isSubagent }: { filePath: string; isSubagent: boolean },
  stat: Stats,
  known: IHistoryFile | undefined,
): Promise<IHistoryFile> => {
  const base = known && await isAppendedTo(known, stat) ? known : null;
  const rows = base ? [...base.rows] : [];
  const countedReplies = new Set(rows.flatMap((row) => row.usage?.id ?? []));
  let cwd = base?.cwd ?? '';

  const offset = await readCompleteLines(filePath, base?.offset ?? 0, (line) => {
    const mayBeRow = line.includes('"assistant"') || line.includes('"user"');
    if (!mayBeRow && (cwd || !line.includes('"cwd"'))) return;
    try {
      const entry = JSON.parse(line.toString('utf-8')) as Record<string, unknown>;
      if (!cwd) cwd = asString(entry.cwd) ?? '';
      const row = parseRow(entry, countedReplies);
      if (row && (!isSubagent || row.usage)) rows.push(row);
    } catch {
      // skip malformed lines
    }
  });

  return {
    filePath,
    isSubagent,
    cwd,
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    ino: stat.ino,
    offset,
    fingerprint: await readFingerprint(filePath, offset),
    rows,
  };
};

// --- Public API ---

export interface IHistorySnapshot {
  /** Includes files Claude Code has deleted since they were indexed. */
  files: IHistoryFile[];
  existingPaths: Set<string>;
  isComplete: boolean;
}

let records: Map<string, IHistoryFile> | null = null;
let snapshot: IHistorySnapshot | null = null;
let refreshedAt = 0;
let refreshing: Promise<IHistorySnapshot> | null = null;

const refresh = async (): Promise<IHistorySnapshot> => {
  records ??= await loadRecords();
  const known = records;
  const { sources, isComplete } = await listHistoryFiles();
  let hasChanges = false;

  await runWithConcurrency(sources.map((source) => async () => {
    try {
      const stat = await fs.stat(source.filePath);
      const previous = known.get(source.filePath);
      if (previous && previous.size === stat.size && previous.mtimeMs === stat.mtimeMs && previous.ino === stat.ino) return;
      const file = await readHistoryFile(source, stat, previous);
      known.set(source.filePath, file);
      hasChanges = true;
      await saveRecord(file);
    } catch (err) {
      reportStatsWarning('history file could not be read', { err: String(err), filePath: source.filePath });
    }
  }), CONCURRENCY_LIMIT);

  // The same object is returned while nothing changed, so callers can keep what they derived from it.
  const isSame = snapshot && !hasChanges
    && snapshot.existingPaths.size === sources.length
    && snapshot.isComplete === isComplete;
  if (!snapshot || !isSame) {
    snapshot = {
      files: [...known.values()],
      existingPaths: new Set(sources.map(({ filePath }) => filePath)),
      isComplete,
    };
  }
  refreshedAt = Date.now();
  return snapshot;
};

export const getHistorySnapshot = (): Promise<IHistorySnapshot> => {
  if (refreshing) return refreshing;
  if (snapshot && Date.now() - refreshedAt < REFRESH_REUSE_MS) return Promise.resolve(snapshot);
  refreshing = refresh().finally(() => { refreshing = null; });
  return refreshing;
};
