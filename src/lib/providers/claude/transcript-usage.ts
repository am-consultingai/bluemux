export interface ICompaction {
  kind: 'compaction';
  time: number;
}

export interface IReplyUsage {
  kind: 'reply';
  time: number;
  id: string;
  model: string;
  input: number;
  cacheRead: number;
  output: number;
}

interface ITranscriptLine {
  timestamp?: string;
  type?: string;
  subtype?: string;
  isSidechain?: boolean;
  message?: {
    id?: string;
    model?: string;
    usage?: {
      input_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
      output_tokens?: number;
    };
  };
}

const SYNTHETIC_MODEL = '<synthetic>';

/** Tool results make lines of several megabytes, so only those that can matter are parsed. */
const canMatter = (line: Buffer): boolean => line.includes('"usage"') || line.includes('"compact_boundary"');

export const readUsageLine = (line: Buffer): IReplyUsage | ICompaction | null => {
  if (!canMatter(line)) return null;
  let entry: ITranscriptLine;
  try {
    entry = JSON.parse(line.toString('utf-8')) as ITranscriptLine;
  } catch {
    return null;
  }
  if (entry.isSidechain) return null;
  const time = Date.parse(entry.timestamp ?? '') || 0;
  if (entry.type === 'system' && entry.subtype === 'compact_boundary') return { kind: 'compaction', time };

  const { id, model, usage } = entry.message ?? {};
  if (entry.type !== 'assistant' || !id || !model || !usage || model === SYNTHETIC_MODEL) return null;
  return {
    kind: 'reply',
    time,
    id,
    model,
    input: (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0),
    cacheRead: usage.cache_read_input_tokens ?? 0,
    output: usage.output_tokens ?? 0,
  };
};
