import type {
  IAggregatedStatsResponse,
  IHistoryResponse,
  IOverviewResponse,
  IProjectStats,
  IProjectsResponse,
  ISessionStats,
  ISessionsResponse,
  IStatsCacheLongestSession,
  IUptimeResponse,
  TPeriod,
} from '@/types/stats';
import { groupByProject, listClaudeSessions } from './claude-sessions';
import { buildDailyStats } from './daily-stats';
import { getHistoryDataset } from './history-dataset';
import { parseHistory } from './history-parser';
import { parseCodexProjects, parseCodexSessions } from './jsonl-parser-codex';
import { mergeCodexOverview } from './overview-codex';
import { extractAllSessionsForDate } from './session-extracts';
import type { ISessionData } from './session-extracts';
import { aggregateStats } from './stats-aggregator';
import { buildOverview, sumCost } from './stats-cache-parser';
import { buildUptime } from './uptime';

export interface IDailyCost {
  date: string;
  sessionCount: number;
  cost: number;
}

const mergeProjects = (claude: IProjectStats[], codex: IProjectStats[]): IProjectStats[] => {
  const map = new Map(claude.map((project) => [project.project, project]));
  for (const project of codex) {
    const existing = map.get(project.project);
    if (existing) {
      existing.sessionCount += project.sessionCount;
      existing.messageCount += project.messageCount;
      existing.totalTokens += project.totalTokens;
    } else {
      map.set(project.project, project);
    }
  }
  return [...map.values()].sort((a, b) => b.totalTokens - a.totalTokens);
};

const getDuration = (session: ISessionStats): number =>
  new Date(session.lastActivityAt).getTime() - new Date(session.startedAt).getTime();

const getLongestSession = (sessions: ISessionStats[]): IStatsCacheLongestSession | null => {
  let longest: IStatsCacheLongestSession | null = null;
  for (const session of sessions) {
    const duration = getDuration(session);
    if (duration <= 0) continue;
    if (!longest || duration > longest.duration) {
      longest = {
        sessionId: session.sessionId,
        duration,
        messageCount: session.messageCount,
        timestamp: session.startedAt,
      };
    }
  }
  return longest;
};

const overview = async (period: TPeriod): Promise<IOverviewResponse> =>
  mergeCodexOverview(buildOverview(buildDailyStats(await getHistoryDataset()), period), period);

const projects = async (period: TPeriod): Promise<IProjectsResponse> => {
  const [dataset, codexProjects] = await Promise.all([getHistoryDataset(), parseCodexProjects(period)]);
  const merged = mergeProjects(groupByProject(listClaudeSessions(dataset, period)), codexProjects);
  return { projects: merged, totalProjects: merged.length };
};

const sessions = async (period: TPeriod): Promise<ISessionsResponse> => {
  const [dataset, codexSessions] = await Promise.all([getHistoryDataset(), parseCodexSessions(period)]);
  const merged = [...listClaudeSessions(dataset, period), ...codexSessions]
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const durations = merged.map(getDuration).filter((duration) => duration > 0);
  return {
    sessions: merged,
    averageDurationMs: durations.length > 0
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : 0,
    longestSession: getLongestSession(merged),
    totalSessions: merged.length,
  };
};

const aggregated = (period: TPeriod): Promise<IAggregatedStatsResponse> => aggregateStats(period);

const uptime = async (): Promise<IUptimeResponse> => buildUptime(await getHistoryDataset());

const history = (period: TPeriod, limit: number): Promise<IHistoryResponse> => parseHistory(period, limit);

const dailyCosts = async (): Promise<IDailyCost[]> => {
  const { dailyActivity, dailyModelTokens } = buildDailyStats(await getHistoryDataset());
  const costByDate = new Map(dailyModelTokens.map((day) => [day.date, sumCost([day])]));
  return dailyActivity.map(({ date, sessionCount }) => ({ date, sessionCount, cost: costByDate.get(date) ?? 0 }));
};

const sessionsForDate = (date: string): Promise<ISessionData[]> => extractAllSessionsForDate(date);

/** What the stats worker can answer. Call through runStatsQuery, because these read the whole history. */
export const statsQueries = { overview, projects, sessions, aggregated, uptime, history, dailyCosts, sessionsForDate };

export type TStatsQueries = typeof statsQueries;
