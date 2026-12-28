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
import type { IHistoryDataset } from './history-dataset';
import type { IDailyModelTokens, IStatsDailyData } from './legacy-days';
import { toLocalDate } from './local-date';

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

const emptyDay = (): IStatsDailyData => ({
  messageCount: 0, sessionCount: 0, toolCallCount: 0, hourCounts: {}, modelTokens: {}, sessions: [],
});

const buildDays = ({ activity, usage, legacyDays }: IHistoryDataset): Map<string, IStatsDailyData> => {
  const days = new Map<string, IStatsDailyData>();
  const dayOf = (time: number): IStatsDailyData => {
    const date = toLocalDate(time)!;
    let day = days.get(date);
    if (!day) {
      day = emptyDay();
      days.set(date, day);
    }
    return day;
  };

  const sessionsByDay = new Map<IStatsDailyData, Map<string, { start: number; end: number; messages: number }>>();
  for (const { time, kind, sessionId, toolCalls } of activity) {
    const day = dayOf(time);
    const messages = kind === 'user' ? 1 : 0;
    day.messageCount += messages;
    day.toolCallCount += toolCalls;
    if (messages) {
      const hour = String(new Date(time).getHours());
      day.hourCounts[hour] = (day.hourCounts[hour] ?? 0) + 1;
    }
    if (!sessionId) continue;

    let sessions = sessionsByDay.get(day);
    if (!sessions) {
      sessions = new Map();
      sessionsByDay.set(day, sessions);
    }
    const session = sessions.get(sessionId);
    if (session) {
      session.messages += messages;
      session.start = Math.min(session.start, time);
      session.end = Math.max(session.end, time);
    } else {
      sessions.set(sessionId, { start: time, end: time, messages });
    }
  }
  for (const [day, sessions] of sessionsByDay) {
    day.sessionCount = sessions.size;
    day.sessions = [...sessions].map(([id, { start, end, messages }]) => ({
      id, start: new Date(start).toISOString(), end: new Date(end).toISOString(), messages,
    }));
  }

  for (const { time, usage: tokens } of usage) {
    const day = dayOf(time);
    const bucket = priceBucketFor(tokens.model, tokens, tokens);
    day.modelTokens[bucket] = addTokens(day.modelTokens[bucket] ?? emptyModelTokens(), tokens);
  }

  for (const [date, day] of Object.entries(legacyDays)) days.set(date, day);
  return days;
};

export const buildDailyStats = (dataset: IHistoryDataset): IStatsCache => summarizeDays(buildDays(dataset));

const summarizeDays = (days: Map<string, IStatsDailyData>): IStatsCache => {
  const dailyActivity: IStatsCacheDailyActivity[] = [];
  const dailyModelTokens: IStatsCacheDailyTokens[] = [];
  const modelUsage: Record<string, IStatsCacheModelUsage> = {};
  const hourCounts: Record<string, number> = {};
  const dayHourCounts: Record<string, number> = {};
  let totalSessions = 0;
  let totalMessages = 0;
  let firstSessionDate = '';
  let longestSession: IStatsCacheLongestSession = { sessionId: '', duration: 0, messageCount: 0, timestamp: '' };

  const allDays = [...days].sort(([a], [b]) => a.localeCompare(b));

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
    lastComputedDate: dayjs().format('YYYY-MM-DD'),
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
