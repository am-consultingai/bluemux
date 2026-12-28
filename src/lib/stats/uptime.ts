import dayjs from 'dayjs';
import type { IUptimeResponse, IStreak, IStreakDay } from '@/types/stats';
import type { IHistoryDataset } from './history-dataset';
import { parseCodexTimestampsByDay } from './jsonl-parser-codex';

const SLOT_MS = 60 * 1000;
const ACTIVITY_GAP_MS = 15 * 60 * 1000;

const computeResponse = (
  sessionTimestamps: Map<string, number[]>,
  periodStart: dayjs.Dayjs,
  nowMs: number,
): IUptimeResponse => {
  const periodStartMs = periodStart.valueOf();
  const totalSlotCount = Math.ceil((nowMs - periodStartMs) / SLOT_MS);
  const slotConcurrency = new Int32Array(totalSlotCount);

  for (const timestamps of sessionTimestamps.values()) {
    if (timestamps.length === 0) continue;
    const sessionSlots = new Set<number>();

    for (let i = 0; i < timestamps.length; i++) {
      const ts = timestamps[i];
      const slot = (ts - periodStartMs) / SLOT_MS | 0;
      sessionSlots.add(slot);

      if (i + 1 < timestamps.length) {
        const nextTs = timestamps[i + 1];
        if (nextTs - ts <= ACTIVITY_GAP_MS) {
          const endSlot = (nextTs - periodStartMs) / SLOT_MS | 0;
          for (let s = slot; s <= endSlot; s++) {
            sessionSlots.add(s);
          }
        }
      }
    }

    for (const slot of sessionSlots) {
      if (slot >= 0 && slot < totalSlotCount) {
        slotConcurrency[slot]++;
      }
    }
  }

  // Extract streaks from slotConcurrency
  const streaks: IStreak[] = [];
  let activeSlots = 0;
  let maxConcurrent = 0;
  const comboSlots: Record<number, number> = {};
  let streakStartSlot = -1;
  let streakMaxC = 0;

  for (let i = 0; i <= totalSlotCount; i++) {
    const c = i < totalSlotCount ? slotConcurrency[i] : 0;

    if (c > 0) {
      if (streakStartSlot < 0) {
        streakStartSlot = i;
        streakMaxC = 0;
      }
      activeSlots++;
      if (c > streakMaxC) streakMaxC = c;
      if (c > maxConcurrent) maxConcurrent = c;
      for (let lvl = 2; lvl <= c; lvl++) {
        comboSlots[lvl] = (comboSlots[lvl] ?? 0) + 1;
      }
    } else if (streakStartSlot >= 0) {
      const startMs = periodStartMs + streakStartSlot * SLOT_MS;
      const endMs = periodStartMs + i * SLOT_MS;
      const isActive = i >= totalSlotCount;
      streaks.push({
        startMs,
        endMs: isActive ? nowMs : endMs,
        durationMinutes: i - streakStartSlot,
        maxConcurrent: streakMaxC,
        active: isActive,
      });
      streakStartSlot = -1;
    }
  }

  // Sort streaks by start descending
  streaks.sort((a, b) => b.startMs - a.startMs);

  // Build per-day segments
  const days: IStreakDay[] = [];
  for (let d = 0; d < 7; d++) {
    const dayStartMs = periodStartMs + d * 86_400_000;
    const dayEndMs = dayStartMs + 86_400_000;
    const date = periodStart.add(d, 'day').format('YYYY-MM-DD');
    const segments: IStreakDay['segments'] = [];

    for (const streak of streaks) {
      if (streak.endMs <= dayStartMs || streak.startMs >= dayEndMs) continue;
      const segStart = Math.max(streak.startMs, dayStartMs);
      const segEnd = Math.min(streak.endMs, dayEndMs);
      const startMinute = ((segStart - dayStartMs) / 60_000) | 0;
      const duration = Math.max(1, ((segEnd - segStart) / 60_000) | 0);
      segments.push({ startMinuteOfDay: startMinute, durationMinutes: duration, maxConcurrent: streak.maxConcurrent });
    }

    segments.sort((a, b) => a.startMinuteOfDay - b.startMinuteOfDay);
    days.push({ date, segments });
  }

  // Summary stats
  const totalStreaks = streaks.length;
  const longestStreakMinutes = totalStreaks > 0 ? Math.max(...streaks.map((s) => s.durationMinutes)) : 0;
  const averageStreakMinutes = totalStreaks > 0 ? Math.round(streaks.reduce((sum, s) => sum + s.durationMinutes, 0) / totalStreaks) : 0;

  const currentStreak = streaks.find((s) => s.active);

  return {
    streaks,
    days,
    longestStreakMinutes,
    averageStreakMinutes,
    totalStreaks,
    totalActiveMinutes: activeSlots,
    currentStreak: {
      active: !!currentStreak,
      minutes: currentStreak?.durationMinutes ?? 0,
      maxConcurrent: currentStreak?.maxConcurrent ?? 0,
    },
    comboMinutes: Object.fromEntries(Object.entries(comboSlots).map(([k, v]) => [Number(k), v])),
    maxConcurrent,
  };
};

export const buildUptime = async ({ activity }: IHistoryDataset): Promise<IUptimeResponse> => {
  const now = dayjs();
  const periodStart = now.subtract(6, 'day').startOf('day');
  const dates = new Set(Array.from({ length: 7 }, (_, d) => periodStart.add(d, 'day').format('YYYY-MM-DD')));

  const sessionTimestamps = new Map<string, number[]>();
  const add = (sessionId: string, times: number[]): void => {
    const existing = sessionTimestamps.get(sessionId);
    if (existing) existing.push(...times);
    else sessionTimestamps.set(sessionId, [...times]);
  };

  const periodStartMs = periodStart.valueOf();
  for (const { time, sessionId } of activity) {
    if (sessionId && time >= periodStartMs) add(sessionId, [time]);
  }
  for (const daySessions of (await parseCodexTimestampsByDay(dates)).values()) {
    for (const [sessionId, times] of daySessions) add(sessionId, times);
  }
  for (const times of sessionTimestamps.values()) times.sort((a, b) => a - b);

  return computeResponse(sessionTimestamps, periodStart, now.valueOf());
};
