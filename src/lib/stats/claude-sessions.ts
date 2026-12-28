import type { IProjectStats, ISessionStats, TPeriod } from '@/types/stats';
import { projectOf } from './history-dataset';
import type { IActivity, IHistoryDataset } from './history-dataset';
import { getPeriodRange } from './period-filter';

interface ISessionTotals {
  first: IActivity;
  last: IActivity;
  messages: number;
  model: string;
  modelTime: number;
  tokens: number;
  cachedTokens: number;
}

const isLater = (a: IActivity, b: IActivity): boolean =>
  a.time > b.time || (a.time === b.time && a.file.filePath > b.file.filePath);

export const listClaudeSessions = ({ activity, usage }: IHistoryDataset, period: TPeriod): ISessionStats[] => {
  const range = getPeriodRange(period);
  const start = range.start.getTime();
  const end = range.end.getTime();
  const isInPeriod = (time: number): boolean => period === 'all' || (time >= start && time <= end);

  const sessions = new Map<string, ISessionTotals>();
  for (const row of activity) {
    if (!row.sessionId || !isInPeriod(row.time)) continue;
    const messages = row.kind === 'user' ? 1 : 0;
    const session = sessions.get(row.sessionId);
    if (!session) {
      sessions.set(row.sessionId, {
        first: row, last: row, messages, model: '', modelTime: -Infinity, tokens: 0, cachedTokens: 0,
      });
      continue;
    }
    session.messages += messages;
    if (row.time < session.first.time) session.first = row;
    if (isLater(row, session.last)) session.last = row;
  }

  for (const { time, sessionId, isSubagent, usage: tokens } of usage) {
    const session = sessions.get(sessionId);
    if (!session || isSubagent || !isInPeriod(time)) continue;
    session.tokens += tokens.input + tokens.output;
    session.cachedTokens += tokens.cacheRead + tokens.cacheCreation;
    if (time >= session.modelTime) {
      session.model = tokens.model;
      session.modelTime = time;
    }
  }

  return [...sessions]
    .map(([sessionId, session]) => ({
      sessionId,
      project: projectOf(session.last.file),
      startedAt: new Date(session.first.time).toISOString(),
      lastActivityAt: new Date(session.last.time).toISOString(),
      messageCount: session.messages,
      totalTokens: session.tokens,
      totalTokensWithCached: session.tokens + session.cachedTokens,
      model: session.model,
    }))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
};

export const groupByProject = (sessions: ISessionStats[]): IProjectStats[] => {
  const projects = new Map<string, IProjectStats>();
  for (const { project, messageCount, totalTokens } of sessions) {
    const existing = projects.get(project);
    if (existing) {
      existing.sessionCount++;
      existing.messageCount += messageCount;
      existing.totalTokens += totalTokens;
    } else {
      projects.set(project, { project, sessionCount: 1, messageCount, totalTokens });
    }
  }
  return [...projects.values()];
};
