import path from 'path';
import { getHistorySnapshot } from './history-index';
import type { IHistoryFile, IHistoryRow, IHistorySnapshot, IHistoryUsage } from './history-index';
import { ensureLegacyDays } from './legacy-days';
import type { IStatsDailyData } from './legacy-days';
import { shortenCwd } from './shorten-cwd';

export interface IActivity extends IHistoryRow {
  file: IHistoryFile;
}

export interface IUsageEntry {
  time: number;
  sessionId: string;
  isSubagent: boolean;
  usage: IHistoryUsage;
}

export interface IHistoryDataset {
  files: IHistoryFile[];
  /** Conversation lines, each counted once. Sub-agent lines are not activity. */
  activity: IActivity[];
  /** Replies of conversations and sub-agents, each counted once. */
  usage: IUsageEntry[];
  /** Days whose history was deleted before the index existed. They replace the same days of the index. */
  legacyDays: Record<string, IStatsDailyData>;
}

/** Forked and moved conversations copy earlier lines into another file. The earliest, original line counts. */
const isPreferred = (a: IActivity, b: IActivity): boolean => {
  if (a.time !== b.time) return a.time < b.time;
  if (a.isForkedCopy !== b.isForkedCopy) return !a.isForkedCopy;
  return a.file.filePath < b.file.filePath;
};

const withoutCopies = (rows: IActivity[], idOf: (row: IActivity) => string | null): IActivity[] => {
  const byId = new Map<string, IActivity>();
  const withoutId: IActivity[] = [];
  for (const row of rows) {
    const id = idOf(row);
    if (!id) {
      withoutId.push(row);
      continue;
    }
    const kept = byId.get(id);
    if (!kept || isPreferred(row, kept)) byId.set(id, row);
  }
  return [...byId.values(), ...withoutId];
};

const buildDataset = ({ files }: IHistorySnapshot, legacyDays: Record<string, IStatsDailyData>): IHistoryDataset => {
  const rows = files.flatMap((file) => file.rows.map((row): IActivity => ({ ...row, file })));
  const replies = withoutCopies(rows.filter((row) => row.usage), (row) => row.usage!.id);
  return {
    files,
    activity: withoutCopies(rows.filter((row) => !row.file.isSubagent), (row) => row.uuid),
    usage: replies.map(({ time, sessionId, file, usage }) => ({
      time, sessionId, isSubagent: file.isSubagent, usage: usage!,
    })),
    legacyDays,
  };
};

export const projectOf = (file: IHistoryFile): string =>
  file.cwd ? shortenCwd(file.cwd) : path.basename(path.dirname(file.filePath));

let latest: { snapshot: IHistorySnapshot; dataset: IHistoryDataset } | null = null;

export const getHistoryDataset = async (): Promise<IHistoryDataset> => {
  const snapshot = await getHistorySnapshot();
  const legacyDays = await ensureLegacyDays(snapshot);
  if (latest?.snapshot !== snapshot) latest = { snapshot, dataset: buildDataset(snapshot, legacyDays) };
  return latest.dataset;
};
