import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const M = 1_000_000;
let home: string;

const reply = (id: string, timestamp: string, usage: object = {}, model = 'claude-opus-5-6') => ({
  type: 'assistant',
  sessionId: 's',
  uuid: `${id}-${timestamp}`,
  timestamp,
  message: { id, model, content: [{ type: 'tool_use' }], usage: { input_tokens: M, output_tokens: 0, ...usage } },
});
const prompt = (timestamp: string, sessionId = 's') => ({ type: 'user', uuid: `u-${timestamp}`, sessionId, timestamp });

const writeHistory = (file: string, entries: object[]) => {
  const target = path.join(home, '.claude/projects/p', file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, entries.map((e) => JSON.stringify(e)).join('\n') + '\n');
};

const cacheFile = () => path.join(home, '.bluemux/stats/cache.json');
const writeCache = (cache: object) => {
  fs.mkdirSync(path.dirname(cacheFile()), { recursive: true });
  fs.writeFileSync(cacheFile(), JSON.stringify(cache));
};

const load = async (now: string, tz = 'UTC') => {
  vi.stubEnv('TZ', tz);
  vi.setSystemTime(new Date(now));
  vi.resetModules();
  const { getHistoryDataset } = await import('@/lib/stats/history-dataset');
  const { buildDailyStats } = await import('@/lib/stats/daily-stats');
  const { buildOverview, sumCost } = await import('@/lib/stats/stats-cache-parser');
  const { statsQueries } = await import('@/lib/stats/queries');
  const cache = buildDailyStats(await getHistoryDataset());
  const costs = Object.fromEntries(cache.dailyModelTokens.map((d) => [d.date, Number(sumCost([d]).toFixed(4))]).filter(([, c]) => c));
  return { cache, costs, overview: buildOverview(cache, 'all'), queries: statsQueries };
};

const oldDay = (sessionId: string, cost: number) => ({
  messageCount: 7, sessionCount: 1, toolCallCount: 0, hourCounts: {},
  modelTokens: { 'claude-opus-5-6': { input: (cost / 4) * M, output: 0, cacheRead: 0, cacheCreation: 0, cacheCreation5m: 0, cacheCreation1h: 0 } },
  sessions: [{ id: sessionId, start: '', end: '', messages: 7 }],
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-stats-'));
  vi.spyOn(os, 'homedir').mockReturnValue(home);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('statistics', () => {
  it('prices each request and adds up models, days and totals consistently', async () => {
    writeHistory('s.jsonl', [
      prompt('2026-12-01T10:00:00Z'),
      reply('a', '2026-12-01T10:00:01Z'),
      reply('a', '2026-12-01T10:00:02Z'),
      reply('b', '2026-12-01T11:00:00Z', { input_tokens: 100_000 }, 'claude-haiku-5-5'),
      reply('c', '2026-12-01T12:00:00Z', { input_tokens: 200_000 }, 'claude-haiku-5-5'),
      reply('d', '2026-12-02T10:00:00Z', { speed: 'fast' }),
    ]);
    const { costs, overview } = await load('2026-12-03T12:00:00Z');
    expect(costs).toEqual({ '2026-12-01': 4.11, '2026-12-02': 8 });
    expect(overview.totalCost).toBeCloseTo(12.11);
    expect(overview.thisMonthCost).toBeCloseTo(12.11);
    expect(overview.modelTokens['claude-haiku-5-5']).toMatchObject({ input: 300_000 });
    expect(overview.modelTokens['claude-haiku-5-5'].cost).toBeCloseTo(0.11);
  });

  it('counts a reply copied into another file once, on the day it was first written', async () => {
    const original = reply('a', '2026-12-01T10:00:00Z');
    writeHistory('z-original.jsonl', [original]);
    writeHistory('a-fork.jsonl', [{ ...original, timestamp: '2026-12-02T10:00:00Z' }, reply('b', '2026-12-02T11:00:00Z')]);
    expect((await load('2026-12-03T12:00:00Z')).costs).toEqual({ '2026-12-01': 4, '2026-12-02': 4 });
  });

  it('counts sub-agents for cost but not for activity', async () => {
    writeHistory('s.jsonl', [prompt('2026-12-01T10:00:00Z'), reply('a', '2026-12-01T10:00:00Z')]);
    writeHistory('s/subagents/agent-1.jsonl', [prompt('2026-12-01T10:01:00Z'), reply('b', '2026-12-01T10:01:00Z')]);
    writeHistory('agent-2.jsonl', [prompt('2026-12-01T10:02:00Z'), reply('c', '2026-12-01T10:02:00Z')]);
    const { cache, costs } = await load('2026-12-03T12:00:00Z');
    expect(costs).toEqual({ '2026-12-01': 12 });
    expect(cache.dailyActivity.find((d) => d.date === '2026-12-01')).toMatchObject({ messageCount: 1, sessionCount: 1, toolCallCount: 1 });
  });

  it.each([
    ['Asia/Jerusalem', '2026-12-02', '2-1'],
    ['America/New_York', '2026-12-01', '2-18'],
  ])('files usage and weekdays by local date in %s', async (tz, date, weekdayHour) => {
    const at = tz === 'Asia/Jerusalem' ? '2026-12-01T23:30:00Z' : '2026-12-01T23:30:00Z';
    writeHistory('s.jsonl', [prompt(at), reply('a', at)]);
    const { cache, costs } = await load('2026-12-05T12:00:00Z', tz);
    expect(costs).toEqual({ [date]: 4 });
    expect(Object.keys(cache.dayHourCounts)).toEqual([tz === 'Asia/Jerusalem' ? '3-1' : weekdayHour]);
  });

  it('counts a reply crossing midnight once', async () => {
    writeHistory('s.jsonl', [
      reply('a', '2026-12-02T23:59:59Z'),
      reply('a', '2026-12-03T00:00:01Z'),
      reply('b', '2026-12-03T09:00:00Z'),
    ]);
    expect((await load('2026-12-03T12:00:00Z')).costs).toEqual({ '2026-12-02': 4, '2026-12-03': 4 });
  });

  it('keeps days of an older cache when any of their history files is gone', async () => {
    writeCache({
      version: 3,
      lastComputedDate: '2026-12-02',
      days: { '2026-11-01': oldDay('deleted', 40), '2026-12-01': oldDay('s', 99), '2026-12-02': { ...oldDay('s', 20), sessions: [{ id: 's' }, { id: 'deleted' }] } },
    });
    writeHistory('s.jsonl', [reply('a', '2026-12-01T10:00:00Z'), reply('b', '2026-12-02T10:00:00Z')]);
    expect((await load('2026-12-03T12:00:00Z')).costs).toEqual({ '2026-11-01': 40, '2026-12-01': 4, '2026-12-02': 20 });
  });

  it('keeps an older cache when no history files are left', async () => {
    writeCache({ version: 3, lastComputedDate: '2026-11-01', days: { '2026-11-01': oldDay('deleted', 40) } });
    expect((await load('2026-12-03T12:00:00Z')).costs).toEqual({ '2026-11-01': 40 });
  });

  it('keeps old days when the first index build was interrupted', async () => {
    writeCache({ version: 4, days: { '2026-11-01': oldDay('deleted', 40) } });
    writeHistory('s.jsonl', [reply('a', '2026-12-01T10:00:00Z')]);
    await load('2026-12-03T12:00:00Z');
    fs.rmSync(path.join(home, '.bluemux/stats/legacy-days.json'));
    expect((await load('2026-12-03T12:00:00Z')).costs).toEqual({ '2026-11-01': 40, '2026-12-01': 4 });
  });

  it('gives lines copied by a fork to the original conversation in every statistic', async () => {
    const original = [prompt('2026-12-02T10:00:00Z'), reply('a', '2026-12-02T10:01:00Z')];
    writeHistory('original.jsonl', original.map((e) => ({ ...e, sessionId: 'original' })));
    writeHistory('a-fork.jsonl', [
      ...original.map((e) => ({ ...e, sessionId: 'fork', forkedFrom: { sessionId: 'original' } })),
      prompt('2026-12-02T12:00:00Z', 'fork'),
    ]);
    const { cache, queries } = await load('2026-12-03T12:00:00Z');
    expect(cache.dailyActivity).toMatchObject([{ messageCount: 2, toolCallCount: 1, sessionCount: 2 }]);
    expect((await queries.sessions('all')).sessions).toMatchObject([
      { sessionId: 'fork', messageCount: 1, startedAt: '2026-12-02T12:00:00.000Z', totalTokens: 0 },
      { sessionId: 'original', messageCount: 1, totalTokens: M, model: 'claude-opus-5-6' },
    ]);
    expect((await queries.projects('all')).projects).toMatchObject([{ project: 'p', sessionCount: 2, messageCount: 2, totalTokens: M }]);
    expect((await queries.uptime()).maxConcurrent).toBe(1);
  });

  it.each([
    ['identical', []],
    ['diverged', [prompt('2026-12-02T09:00:00Z')]],
  ])('lists a conversation stored in two folders once (%s copies)', async (_, onlyInOlder) => {
    const shared = [prompt('2026-12-02T10:00:00Z'), reply('a', '2026-12-02T10:01:00Z')];
    writeHistory('../older/s.jsonl', [{ cwd: '/work/older' }, ...onlyInOlder, ...shared]);
    writeHistory('../newer/s.jsonl', [{ cwd: '/work/newer' }, ...shared, prompt('2026-12-02T11:00:00Z')]);
    const { queries } = await load('2026-12-03T12:00:00Z');
    expect((await queries.sessions('all')).sessions).toMatchObject([
      { sessionId: 's', project: '/work/newer', messageCount: 2 + onlyInOlder.length, totalTokens: M },
    ]);
  });

  it('limits sessions to the period, by local day', async () => {
    writeHistory('s.jsonl', [prompt('2026-12-02T21:00:00Z'), prompt('2026-12-02T23:00:00Z')]);
    const { queries } = await load('2026-12-03T08:00:00Z', 'Asia/Jerusalem');
    expect((await queries.sessions('today')).sessions).toMatchObject([{ messageCount: 1, startedAt: '2026-12-02T23:00:00.000Z' }]);
    expect((await queries.uptime()).days.find((d) => d.date === '2026-12-03')?.segments).toHaveLength(1);
  });

  it('extracts the conversations of one day for the daily report', async () => {
    const said = (timestamp: string, text: string) => ({ ...prompt(timestamp), cwd: '/work/app', message: { content: text } });
    writeHistory('s.jsonl', [said('2026-12-01T10:00:00Z', 'yesterday'), said('2026-12-02T10:00:00Z', 'fix the login')]);
    const { queries } = await load('2026-12-03T12:00:00Z');
    expect(await queries.sessionsForDate('2026-12-02')).toMatchObject([{ project: '/work/app', msgCount: 1, firstMessage: 'fix the login' }]);
  });

  it('answers simultaneous first queries without failed writes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeHistory('s.jsonl', [prompt('2026-12-01T10:00:00Z')]);
    vi.resetModules();
    const { statsQueries } = await import('@/lib/stats/queries');
    await Promise.all([statsQueries.uptime(), statsQueries.dailyCosts(), statsQueries.overview('all'), statsQueries.sessions('all')]);
    expect(warn).not.toHaveBeenCalled();
    expect(fs.readdirSync(path.join(home, '.bluemux/stats')).sort()).toEqual(['index', 'legacy-days.json']);
  });

  it('does not take days for deleted while a folder is unreadable', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeCache({ version: 4, days: { '2026-12-01': oldDay('other', 99) } });
    writeHistory('s.jsonl', [reply('a', '2026-12-01T10:00:00Z')]);
    writeHistory('../q/other.jsonl', [reply('b', '2026-12-01T10:00:00Z')]);
    const { default: fsPromises } = await import('fs/promises');
    const readdir = fsPromises.readdir;
    const denied = vi.spyOn(fsPromises, 'readdir').mockImplementation(((dir: string, options: object) =>
      dir.endsWith('/q')
        ? Promise.reject(Object.assign(new Error('denied'), { code: 'EACCES' }))
        : readdir(dir, options as never)) as never);
    await load('2026-12-03T12:00:00Z');
    denied.mockRestore();
    expect((await load('2026-12-03T12:00:00Z')).costs).toEqual({ '2026-12-01': 8 });
  });

  it('finds conversations next to an unreadable subfolder', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    writeHistory('s.jsonl', [reply('a', '2026-12-01T10:00:00Z')]);
    const { default: fsPromises } = await import('fs/promises');
    const readdir = fsPromises.readdir;
    vi.spyOn(fsPromises, 'readdir').mockImplementation(((dir: string, options?: { recursive?: boolean }) =>
      options?.recursive
        ? Promise.reject(Object.assign(new Error('denied'), { code: 'EACCES' }))
        : readdir(dir, options as never)) as never);
    expect((await load('2026-12-03T12:00:00Z')).costs).toEqual({ '2026-12-01': 4 });
  });
});
