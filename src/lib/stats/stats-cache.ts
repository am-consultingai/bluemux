import fs from 'fs/promises';
import { createReadStream } from 'fs';
import path from 'path';
import os from 'os';
import readline from 'readline';
import dayjs from 'dayjs';
import type {
  IStatsCache,
  IStatsCacheDailyActivity,
  IStatsCacheDailyTokens,
  IStatsCacheModelUsage,
  IStatsCacheLongestSession,
  ITokenBreakdown,
} from '@/types/stats';
import { calculateBucketCost, modelOfPriceBucket, priceBucketFor } from '@/lib/claude-tokens';
import { toLocalDate } from './local-date';

const CACHE_VERSION = 4;
const CACHE_DIR = path.join(os.homedir(), '.bluemux', 'stats');
const CACHE_PATH = path.join(CACHE_DIR, 'cache.json');
const PROJECTS_DIR = path.join(os.homedir(), '.claude', 'projects');
const CONCURRENCY_LIMIT = 10;

// --- Cache types ---

interface IDailyModelTokens {
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
  cacheCreation5m: number;
  cacheCreation1h: number;
}

const emptyModelTokens = (): IDailyModelTokens => ({
  input: 0, output: 0, cacheRead: 0, cacheCreation: 0, cacheCreation5m: 0, cacheCreation1h: 0,
});

const addTokens = (a: IDailyModelTokens, b: IDailyModelTokens): IDailyModelTokens => ({
  input: a.input + b.input,
  output: a.output + b.output,
  cacheRead: a.cacheRead + b.cacheRead,
  cacheCreation: a.cacheCreation + b.cacheCreation,
  cacheCreation5m: a.cacheCreation5m + b.cacheCreation5m,
  cacheCreation1h: a.cacheCreation1h + b.cacheCreation1h,
});

interface IStatsDailyData {
  messageCount: number;
  sessionCount: number;
  toolCallCount: number;
  hourCounts: Record<string, number>;
  /** Keyed by price bucket, see priceBucketFor. */
  modelTokens: Record<string, IDailyModelTokens>;
  sessions: { id: string; start: string; end: string; messages: number }[];
}

const emptyDay = (): IStatsDailyData => ({
  messageCount: 0, sessionCount: 0, toolCallCount: 0, hourCounts: {}, modelTokens: {}, sessions: [],
});

interface IStatsFileCache {
  version: number;
  lastComputedDate: string;
  days: Record<string, IStatsDailyData>;
}

interface IUsageRecord {
  id: string | null;
  timestamp: string;
  date: string;
  bucket: string;
  tokens: IDailyModelTokens;
}

interface IParsedFile {
  days: Map<string, IStatsDailyData>;
  usage: IUsageRecord[];
}

interface IHistoryFile {
  filePath: string;
  isSubagent: boolean;
}

// --- JSONL parsing ---

export const collectJsonlFiles = async (): Promise<string[]> => {
  const result: string[] = [];
  try {
    const projectDirs = await fs.readdir(PROJECTS_DIR);
    for (const dir of projectDirs) {
      const projectPath = path.join(PROJECTS_DIR, dir);
      const stat = await fs.stat(projectPath).catch(() => null);
      if (!stat?.isDirectory()) continue;

      const files = await fs.readdir(projectPath).catch(() => []);
      for (const file of files) {
        if (file.endsWith('.jsonl') && !/^agent-/.test(file)) {
          result.push(path.join(projectPath, file));
        }
      }
    }
  } catch {
    // projects dir doesn't exist
  }
  return result;
};

const SUBAGENT_FILE_RE = /(?:^|\/)agent-[^/]*\.jsonl$/;

const collectSubagentFiles = async (): Promise<string[]> => {
  const projectDirs = await fs.readdir(PROJECTS_DIR).catch(() => []);
  const perProject = await Promise.all(projectDirs.map(async (dir) => {
    const projectPath = path.join(PROJECTS_DIR, dir);
    const files = await fs.readdir(projectPath, { recursive: true }).catch(() => [] as string[]);
    return files.filter((file) => SUBAGENT_FILE_RE.test(file)).map((file) => path.join(projectPath, file));
  }));
  return perProject.flat();
};

const collectHistoryFiles = async (): Promise<IHistoryFile[]> => {
  const [sessions, subagents] = await Promise.all([collectJsonlFiles(), collectSubagentFiles()]);
  return [
    ...sessions.map((filePath) => ({ filePath, isSubagent: false })),
    ...subagents.map((filePath) => ({ filePath, isSubagent: true })),
  ];
};

const readTokens = (usage: Record<string, unknown>): IDailyModelTokens => {
  const cacheCreation = Number(usage.cache_creation_input_tokens ?? 0);
  const split = usage.cache_creation as Record<string, unknown> | undefined;
  const cacheCreation1h = Number(split?.ephemeral_1h_input_tokens ?? 0);
  return {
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

const parseDaysFromFile = async (
  { filePath, isSubagent }: IHistoryFile,
  targetDates: Set<string>,
): Promise<IParsedFile> => {
  const usageRecords: IUsageRecord[] = [];
  const days = new Map<string, IStatsDailyData>();
  const sessionsByDay = new Map<string, Map<string, { start: string; end: string; messages: number }>>();
  const countedUsageIds = new Set<string>();

  try {
    const stream = createReadStream(filePath, { encoding: 'utf-8' });
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

    for await (const line of rl) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line) as Record<string, unknown>;
        const timestamp = String(entry.timestamp ?? '');
        if (!timestamp) continue;

        const date = toLocalDate(timestamp);
        const type = String(entry.type ?? '');
        if (!date || (type !== 'user' && type !== 'assistant')) continue;

        if (type === 'assistant') {
          const message = entry.message as Record<string, unknown> | undefined;
          const model = String(message?.model ?? '');
          const usage = message?.usage as Record<string, unknown> | undefined;
          const id = (typeof message?.id === 'string' && message.id) || String(entry.uuid ?? '') || null;
          // One reply spans several lines that repeat its usage. Its first line decides the day, so ids
          // are remembered before the date filter; otherwise a reply crossing midnight counts twice.
          const isRepeat = id !== null && countedUsageIds.has(id);
          if (model && !model.startsWith('<') && usage && !isRepeat) {
            if (id) countedUsageIds.add(id);
            if (targetDates.has(date)) {
              const tokens = readTokens(usage);
              const bucket = priceBucketFor(model, tokens, { speed: usage.speed, inferenceGeo: usage.inference_geo });
              usageRecords.push({ id, timestamp, date, bucket, tokens });
            }
          }
        }

        if (isSubagent || !targetDates.has(date)) continue;

        const sessionId = String(entry.sessionId ?? '');
        const hour = String(new Date(timestamp).getHours());

        let day = days.get(date);
        if (!day) {
          day = emptyDay();
          days.set(date, day);
          sessionsByDay.set(date, new Map());
        }

        const daySessions = sessionsByDay.get(date)!;

        if (type === 'user') {
          day.messageCount++;
          day.hourCounts[hour] = (day.hourCounts[hour] ?? 0) + 1;

          if (sessionId) {
            const sess = daySessions.get(sessionId);
            if (sess) {
              sess.messages++;
              if (timestamp > sess.end) sess.end = timestamp;
              if (timestamp < sess.start) sess.start = timestamp;
            } else {
              daySessions.set(sessionId, { start: timestamp, end: timestamp, messages: 1 });
            }
          }
        }

        if (type === 'assistant') {
          const message = entry.message as Record<string, unknown> | undefined;
          if (!message) continue;

          const content = message.content as unknown[];
          if (Array.isArray(content)) {
            const toolUseCount = content.filter(
              (c) => typeof c === 'object' && c !== null && (c as Record<string, unknown>).type === 'tool_use',
            ).length;
            day.toolCallCount += toolUseCount;
          }

          if (sessionId) {
            const sess = daySessions.get(sessionId);
            if (sess) {
              if (timestamp > sess.end) sess.end = timestamp;
              if (timestamp < sess.start) sess.start = timestamp;
            } else {
              daySessions.set(sessionId, { start: timestamp, end: timestamp, messages: 0 });
            }
          }
        }
      } catch {
        // skip malformed lines
      }
    }
  } catch {
    // file read error
  }

  for (const [date, daySessions] of sessionsByDay) {
    const day = days.get(date);
    if (!day) continue;
    day.sessionCount = daySessions.size;
    day.sessions = Array.from(daySessions.entries()).map(([id, s]) => ({
      id,
      start: s.start,
      end: s.end,
      messages: s.messages,
    }));
  }

  return { days, usage: usageRecords };
};

const runWithConcurrency = async <T>(tasks: (() => Promise<T>)[], limit: number): Promise<T[]> => {
  const results: T[] = [];
  let index = 0;

  const runNext = async (): Promise<void> => {
    while (index < tasks.length) {
      const current = index++;
      results[current] = await tasks[current]();
    }
  };

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, () => runNext());
  await Promise.all(workers);
  return results;
};

const mergeDailyData = (target: IStatsDailyData, source: IStatsDailyData): void => {
  target.messageCount += source.messageCount;
  target.toolCallCount += source.toolCallCount;

  for (const [hour, count] of Object.entries(source.hourCounts)) {
    target.hourCounts[hour] = (target.hourCounts[hour] ?? 0) + count;
  }

  const existingIds = new Set(target.sessions.map((s) => s.id));
  for (const sess of source.sessions) {
    if (existingIds.has(sess.id)) {
      const existing = target.sessions.find((s) => s.id === sess.id)!;
      existing.messages += sess.messages;
      if (sess.start < existing.start) existing.start = sess.start;
      if (sess.end > existing.end) existing.end = sess.end;
    } else {
      target.sessions.push(sess);
    }
  }
  target.sessionCount = target.sessions.length;
};

// --- Cache read/write ---

const readCache = async (): Promise<IStatsFileCache | null> => {
  try {
    const content = await fs.readFile(CACHE_PATH, 'utf-8');
    return JSON.parse(content) as IStatsFileCache;
  } catch {
    return null;
  }
};

const writeCache = async (cache: IStatsFileCache): Promise<void> => {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(CACHE_PATH, JSON.stringify(cache), 'utf-8');
};

// --- In-memory cache for hot path ---

const MEMORY_TTL = 300_000;
let memoryCache: { data: IStatsCache; expiresAt: number } | null = null;

// --- Main: build or update cache, return IStatsCache ---

const findFirstDateFromFile = async (filePath: string): Promise<string | null> => {
  try {
    const stream = createReadStream(filePath, { encoding: 'utf-8' });
    const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

    for await (const line of rl) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line) as Record<string, unknown>;
        const date = toLocalDate(String(entry.timestamp ?? ''));
        if (date) return date;
      } catch {
        // skip
      }
    }
  } catch {
    // skip
  }
  return null;
};

const findFirstDate = async (): Promise<string | null> => {
  const files = await collectHistoryFiles();
  if (files.length === 0) return null;

  const tasks = files.map((f) => () => findFirstDateFromFile(f.filePath));
  const results = await runWithConcurrency(tasks, CONCURRENCY_LIMIT);
  const dates = results.filter((d): d is string => d !== null);
  if (dates.length === 0) return null;
  dates.sort();
  return dates[0];
};

/** Resumed and forked sessions copy earlier replies into a new file. Only the earliest copy counts. */
const dedupeUsage = (usage: { record: IUsageRecord; filePath: string }[]): IUsageRecord[] => {
  const byId = new Map<string, { record: IUsageRecord; filePath: string }>();
  const withoutId: IUsageRecord[] = [];
  for (const candidate of usage) {
    const { id, timestamp } = candidate.record;
    if (!id) {
      withoutId.push(candidate.record);
      continue;
    }
    const kept = byId.get(id);
    const isEarlier = !kept
      || timestamp < kept.record.timestamp
      || (timestamp === kept.record.timestamp && candidate.filePath < kept.filePath);
    if (isEarlier) byId.set(id, candidate);
  }
  return [...[...byId.values()].map(({ record }) => record), ...withoutId];
};

const computeMissingDays = async (targetDates: Set<string>): Promise<Map<string, IStatsDailyData>> => {
  if (targetDates.size === 0) return new Map();

  const files = await collectHistoryFiles();
  const tasks = files.map((f) => () => parseDaysFromFile(f, targetDates));
  const allResults = await runWithConcurrency(tasks, CONCURRENCY_LIMIT);

  const merged = new Map<string, IStatsDailyData>();
  for (const { days } of allResults) {
    for (const [date, data] of days) {
      const existing = merged.get(date);
      if (existing) {
        mergeDailyData(existing, data);
      } else {
        merged.set(date, data);
      }
    }
  }

  const usage = allResults.flatMap((result, i) =>
    result.usage.map((record) => ({ record, filePath: files[i].filePath })));
  for (const { date, bucket, tokens } of dedupeUsage(usage)) {
    let day = merged.get(date);
    if (!day) {
      day = emptyDay();
      merged.set(date, day);
    }
    day.modelTokens[bucket] = addTokens(day.modelTokens[bucket] ?? emptyModelTokens(), tokens);
  }

  return merged;
};

/**
 * A new cache format rebuilds every day from the history, but Claude Code deletes old history files. Days
 * that lost at least one session's file keep their old figures, which would otherwise shrink or vanish.
 */
const restoreDaysWithDeletedFiles = async (
  rebuilt: Map<string, IStatsDailyData>,
  outdated: IStatsFileCache,
): Promise<void> => {
  const sessionIds = new Set((await collectJsonlFiles()).map((file) => path.basename(file, '.jsonl')));
  for (const [date, day] of Object.entries(outdated.days)) {
    if (day.sessions.some((session) => !sessionIds.has(session.id))) rebuilt.set(date, day);
  }
};

export const getStatsCache = async (): Promise<IStatsCache> => {
  if (memoryCache && Date.now() < memoryCache.expiresAt) {
    return memoryCache.data;
  }

  const yesterday = dayjs().subtract(1, 'day').format('YYYY-MM-DD');
  const today = dayjs().format('YYYY-MM-DD');

  const stored = await readCache();
  const outdated = stored && stored.version !== CACHE_VERSION ? stored : null;
  let cache = outdated ? null : stored;

  const missingDates = new Set<string>();
  missingDates.add(today);

  if (!cache) {
    cache = { version: CACHE_VERSION, lastComputedDate: '', days: {} };
    const firstDate = await findFirstDate();
    if (!firstDate && !outdated) {
      return buildStatsCache(cache, today);
    }
    let d = dayjs(firstDate ?? today);
    const end = dayjs(yesterday);
    while (d.isBefore(end) || d.isSame(end)) {
      missingDates.add(d.format('YYYY-MM-DD'));
      d = d.add(1, 'day');
    }
  } else {
    if (cache.lastComputedDate < yesterday) {
      let d = dayjs(cache.lastComputedDate).add(1, 'day');
      const end = dayjs(yesterday);
      while (d.isBefore(end) || d.isSame(end)) {
        const dateStr = d.format('YYYY-MM-DD');
        if (!cache.days[dateStr]) {
          missingDates.add(dateStr);
        }
        d = d.add(1, 'day');
      }
    }
  }

  const newDays = await computeMissingDays(missingDates);
  if (outdated) await restoreDaysWithDeletedFiles(newDays, outdated);

  for (const [date, data] of newDays) {
    if (date === today) continue;
    cache.days[date] = data;
  }

  cache.lastComputedDate = yesterday;
  await writeCache(cache);

  const todayData = newDays.get(today) ?? null;
  const result = buildStatsCache(cache, today, todayData);

  memoryCache = { data: result, expiresAt: Date.now() + MEMORY_TTL };
  return result;
};

const buildStatsCache = (
  cache: IStatsFileCache,
  today: string,
  todayData?: IStatsDailyData | null,
): IStatsCache => {
  const dailyActivity: IStatsCacheDailyActivity[] = [];
  const dailyModelTokens: IStatsCacheDailyTokens[] = [];
  const modelUsage: Record<string, IStatsCacheModelUsage> = {};
  const hourCounts: Record<string, number> = {};
  const dayHourCounts: Record<string, number> = {};
  let totalSessions = 0;
  let totalMessages = 0;
  let firstSessionDate = '';
  let longestSession: IStatsCacheLongestSession = { sessionId: '', duration: 0, messageCount: 0, timestamp: '' };

  const allDays: [string, IStatsDailyData][] = Object.entries(cache.days);
  if (todayData) {
    allDays.push([today, todayData]);
  }
  allDays.sort((a, b) => a[0].localeCompare(b[0]));

  for (const [date, day] of allDays) {
    if (!firstSessionDate && day.messageCount > 0) {
      firstSessionDate = date;
    }

    dailyActivity.push({
      date,
      messageCount: day.messageCount,
      sessionCount: day.sessionCount,
      toolCallCount: day.toolCallCount,
    });

    const tokensByModel: Record<string, ITokenBreakdown> = {};
    for (const [bucket, tokens] of Object.entries(day.modelTokens)) {
      const model = modelOfPriceBucket(bucket);
      const cost = calculateBucketCost(bucket, tokens);
      const previous = tokensByModel[model];
      tokensByModel[model] = {
        ...addTokens(previous ?? emptyModelTokens(), tokens),
        cost: (previous?.cost ?? 0) + cost,
      };

      if (!modelUsage[model]) {
        modelUsage[model] = {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadInputTokens: 0,
          cacheCreationInputTokens: 0,
          cacheCreation5mInputTokens: 0,
          cacheCreation1hInputTokens: 0,
          webSearchRequests: 0,
          costUSD: 0,
          contextWindow: 0,
          maxOutputTokens: 0,
        };
      }
      const mu = modelUsage[model];
      mu.inputTokens += tokens.input;
      mu.outputTokens += tokens.output;
      mu.cacheReadInputTokens += tokens.cacheRead;
      mu.cacheCreationInputTokens += tokens.cacheCreation;
      mu.cacheCreation5mInputTokens += tokens.cacheCreation5m;
      mu.cacheCreation1hInputTokens += tokens.cacheCreation1h;
      mu.costUSD += cost;
    }

    dailyModelTokens.push({ date, tokensByModel });

    const dow = dayjs(date).day();
    for (const [hour, count] of Object.entries(day.hourCounts)) {
      hourCounts[hour] = (hourCounts[hour] ?? 0) + count;
      const dhKey = `${dow}-${hour}`;
      dayHourCounts[dhKey] = (dayHourCounts[dhKey] ?? 0) + count;
    }

    totalSessions += day.sessionCount;
    totalMessages += day.messageCount;

    for (const sess of day.sessions) {
      const duration = new Date(sess.end).getTime() - new Date(sess.start).getTime();
      if (duration > longestSession.duration) {
        longestSession = {
          sessionId: sess.id,
          duration,
          messageCount: sess.messages,
          timestamp: sess.start,
        };
      }
    }
  }

  return {
    version: CACHE_VERSION,
    lastComputedDate: today,
    dailyActivity,
    dailyModelTokens,
    modelUsage,
    totalSessions,
    totalMessages,
    longestSession,
    firstSessionDate,
    hourCounts,
    dayHourCounts,
    totalSpeculationTimeSavedMs: 0,
  };
};
