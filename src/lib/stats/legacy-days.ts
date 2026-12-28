import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { writeFileAtomically } from './history-index';
import type { IHistorySnapshot } from './history-index';
import { reportStatsWarning } from './warnings';

const STATS_DIR = path.join(os.homedir(), '.bluemux', 'stats');
const OLD_CACHE_PATH = path.join(STATS_DIR, 'cache.json');

/** Written once, after the first complete index, so its existence also means that the index is ready. */
export const LEGACY_DAYS_PATH = path.join(STATS_DIR, 'legacy-days.json');

export interface IDailyModelTokens {
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation: number;
  cacheCreation5m: number;
  cacheCreation1h: number;
}

export interface IStatsDailyData {
  messageCount: number;
  sessionCount: number;
  toolCallCount: number;
  hourCounts: Record<string, number>;
  /** Keyed by price bucket, see priceBucketFor. */
  modelTokens: Record<string, IDailyModelTokens>;
  sessions: { id: string; start: string; end: string; messages: number }[];
}

type TLegacyDays = Record<string, IStatsDailyData>;

/** The first cache versions didn't split cache writes by lifetime. */
const normalizeTokens = (tokens: Partial<IDailyModelTokens>): IDailyModelTokens => {
  const cacheCreation = tokens.cacheCreation ?? 0;
  const cacheCreation1h = tokens.cacheCreation1h ?? 0;
  return {
    input: tokens.input ?? 0,
    output: tokens.output ?? 0,
    cacheRead: tokens.cacheRead ?? 0,
    cacheCreation,
    cacheCreation5m: tokens.cacheCreation5m ?? Math.max(0, cacheCreation - cacheCreation1h),
    cacheCreation1h,
  };
};

const readJson = async <T>(filePath: string): Promise<T | null> => {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf-8')) as T;
  } catch {
    return null;
  }
};

/** Days of the old cache that lost at least one conversation's file keep their old figures. */
const findDaysWithDeletedFiles = async (existingPaths: Set<string>): Promise<TLegacyDays> => {
  const cache = await readJson<{ days?: TLegacyDays }>(OLD_CACHE_PATH);
  const sessionIds = new Set([...existingPaths].map((file) => path.basename(file, '.jsonl')));
  return Object.fromEntries(Object.entries(cache?.days ?? {})
    .filter(([, day]) => (day.sessions ?? []).some((session) => !sessionIds.has(session.id)))
    .map(([date, day]) => [date, {
      ...day,
      modelTokens: Object.fromEntries(
        Object.entries(day.modelTokens ?? {}).map(([bucket, tokens]) => [bucket, normalizeTokens(tokens)]),
      ),
    }]));
};

const loadLegacyDays = async (
  { existingPaths, isComplete }: IHistorySnapshot,
): Promise<{ days: TLegacyDays; isSaved: boolean }> => {
  const stored = await readJson<TLegacyDays>(LEGACY_DAYS_PATH);
  if (stored) return { days: stored, isSaved: true };

  const days = await findDaysWithDeletedFiles(existingPaths);
  if (!isComplete) return { days, isSaved: false };
  try {
    await writeFileAtomically(LEGACY_DAYS_PATH, JSON.stringify(days));
    return { days, isSaved: true };
  } catch (err) {
    reportStatsWarning('legacy stats write failed', { err: String(err) });
    return { days, isSaved: false };
  }
};

let loading: ReturnType<typeof loadLegacyDays> | null = null;

/** Shared by simultaneous queries. Tried again later if the result couldn't be saved. */
export const ensureLegacyDays = async (snapshot: IHistorySnapshot): Promise<TLegacyDays> => {
  loading ??= loadLegacyDays(snapshot);
  const { days, isSaved } = await loading;
  if (!isSaved) loading = null;
  return days;
};
