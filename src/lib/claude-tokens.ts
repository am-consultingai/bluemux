// USD per million tokens
// https://platform.claude.com/docs/en/about-claude/pricing
interface IModelPricing {
  input: number;
  output: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  cacheRead: number;
}

export interface ITokenCounts {
  input: number;
  output: number;
  cacheRead: number;
  cacheCreation5m: number;
  cacheCreation1h: number;
}

// Newest first within each family: unlisted versions are priced like the first match of their family.
const MODEL_PRICING: Record<string, IModelPricing> = {
  'fable-5-2': { input: 8, output: 40, cacheWrite5m: 10, cacheWrite1h: 16, cacheRead: 0.2 },
  'fable-5-1': { input: 10, output: 50, cacheWrite5m: 12.5, cacheWrite1h: 20, cacheRead: 0.25 },
  'fable-5': { input: 10, output: 50, cacheWrite5m: 12.5, cacheWrite1h: 20, cacheRead: 1 },
  'mythos-5-2': { input: 8, output: 40, cacheWrite5m: 10, cacheWrite1h: 16, cacheRead: 0.2 },
  'mythos-5-1': { input: 10, output: 50, cacheWrite5m: 12.5, cacheWrite1h: 20, cacheRead: 0.25 },
  'mythos-5': { input: 10, output: 50, cacheWrite5m: 12.5, cacheWrite1h: 20, cacheRead: 1 },
  'opus-5-6': { input: 4, output: 20, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2 },
  'opus-5-5': { input: 4, output: 20, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2 },
  'opus-5': { input: 5, output: 25, cacheWrite5m: 6.25, cacheWrite1h: 10, cacheRead: 0.5 },
  'opus-4-8': { input: 5, output: 25, cacheWrite5m: 6.25, cacheWrite1h: 10, cacheRead: 0.5 },
  'opus-4-7': { input: 5, output: 25, cacheWrite5m: 6.25, cacheWrite1h: 10, cacheRead: 0.5 },
  'opus-4-6': { input: 5, output: 25, cacheWrite5m: 6.25, cacheWrite1h: 10, cacheRead: 0.5 },
  'opus-4-5': { input: 5, output: 25, cacheWrite5m: 6.25, cacheWrite1h: 10, cacheRead: 0.5 },
  'opus-4-1': { input: 15, output: 75, cacheWrite5m: 18.75, cacheWrite1h: 30, cacheRead: 1.5 },
  'opus-4': { input: 15, output: 75, cacheWrite5m: 18.75, cacheWrite1h: 30, cacheRead: 1.5 },
  'opus-3': { input: 15, output: 75, cacheWrite5m: 18.75, cacheWrite1h: 30, cacheRead: 1.5 },
  'sonnet-5-6': { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.1 },
  'sonnet-5-5': { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.1 },
  'sonnet-5': { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.2 },
  'sonnet-4-6': { input: 3, output: 15, cacheWrite5m: 3.75, cacheWrite1h: 6, cacheRead: 0.3 },
  'sonnet-4-5': { input: 3, output: 15, cacheWrite5m: 3.75, cacheWrite1h: 6, cacheRead: 0.3 },
  'sonnet-4': { input: 3, output: 15, cacheWrite5m: 3.75, cacheWrite1h: 6, cacheRead: 0.3 },
  'sonnet-3-7': { input: 3, output: 15, cacheWrite5m: 3.75, cacheWrite1h: 6, cacheRead: 0.3 },
  'sonnet-3-5': { input: 3, output: 15, cacheWrite5m: 3.75, cacheWrite1h: 6, cacheRead: 0.3 },
  'haiku-5-5': { input: 0.1, output: 0.5, cacheWrite5m: 0.125, cacheWrite1h: 0.2, cacheRead: 0.01 },
  'haiku-4-5': { input: 1, output: 5, cacheWrite5m: 1.25, cacheWrite1h: 2, cacheRead: 0.1 },
  'haiku-3-5': { input: 0.8, output: 4, cacheWrite5m: 1, cacheWrite1h: 1.6, cacheRead: 0.08 },
  'haiku-3': { input: 0.25, output: 1.25, cacheWrite5m: 0.3, cacheWrite1h: 0.5, cacheRead: 0.03 },
};

// Cache rates keep the model's normal ratio to its input price.
const FAST_PRICING: Record<string, IModelPricing> = {
  'fable-5-2': { input: 16, output: 80, cacheWrite5m: 20, cacheWrite1h: 32, cacheRead: 0.4 },
  'mythos-5-2': { input: 16, output: 80, cacheWrite5m: 20, cacheWrite1h: 32, cacheRead: 0.4 },
  'opus-5-6': { input: 8, output: 40, cacheWrite5m: 10, cacheWrite1h: 16, cacheRead: 0.4 },
  'opus-5-5': { input: 8, output: 40, cacheWrite5m: 10, cacheWrite1h: 16, cacheRead: 0.4 },
  'opus-5': { input: 10, output: 50, cacheWrite5m: 12.5, cacheWrite1h: 20, cacheRead: 1 },
  'opus-4-8': { input: 10, output: 50, cacheWrite5m: 12.5, cacheWrite1h: 20, cacheRead: 1 },
  'opus-4-6': { input: 30, output: 150, cacheWrite5m: 37.5, cacheWrite1h: 60, cacheRead: 3 },
};

const LONG_PROMPT_THRESHOLD = 100_000;
const LONG_PROMPT_PRICING: Record<string, IModelPricing> = {
  'haiku-5-5': { input: 0.5, output: 2.5, cacheWrite5m: 0.625, cacheWrite1h: 1, cacheRead: 0.05 },
};

const US_INFERENCE_MULTIPLIER = 1.1;
const DEFAULT_FAMILY = 'sonnet';

// --- Model key extraction ---

const extractModelKey = (modelId: string): string | null => {
  const cleaned = modelId
    .replace(/\[.*?\]$/, '')
    .replace(/-v\d+(?::\d+)?$/, '')
    .replace(/[-@]\d{8}$/, '');
  const match = cleaned.match(/claude-([a-z]+(?:-\d+)+)$/);
  if (match) return match[1];
  // Claude 3 ids put the version before the family: claude-3-5-sonnet
  const legacy = cleaned.match(/claude-(\d+(?:-\d+)*)-([a-z]+)$/);
  return legacy ? `${legacy[2]}-${legacy[1]}` : null;
};

export const normalizeModelName = (modelId: string): string => {
  const key = extractModelKey(modelId);
  return key ? `claude-${key}` : modelId;
};

const capitalize = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

export const formatModelDisplayName = (modelId: string): string => {
  const key = extractModelKey(modelId);
  if (key) {
    const [family, ...version] = key.split('-');
    return `${capitalize(family)} ${version.join('.')}`;
  }
  const match = modelId.match(/claude-(\w+)/);
  return match ? capitalize(match[1]) : modelId;
};

// --- Cost calculation ---

const findPricedKey = (modelId: string): string => {
  const key = extractModelKey(modelId);
  if (key && MODEL_PRICING[key]) return key;
  const lower = modelId.toLowerCase();
  const keys = Object.keys(MODEL_PRICING);
  return keys.find((k) => lower.includes(k.split('-')[0]))
    ?? keys.find((k) => k.startsWith(DEFAULT_FAMILY))!;
};

const BUCKET_SEPARATOR = '#';

/**
 * Groups requests that share the same rates: the model id plus whatever changes its price. Keeping tokens
 * per bucket, instead of costs, lets prices change without reading the history again.
 */
export const priceBucketFor = (
  modelId: string,
  tokens: ITokenCounts,
  request: { speed?: unknown; inferenceGeo?: unknown } = {},
): string => {
  const key = findPricedKey(modelId);
  const promptTokens = tokens.input + tokens.cacheRead + tokens.cacheCreation5m + tokens.cacheCreation1h;
  const flags: string[] = [];
  if (LONG_PROMPT_PRICING[key] && promptTokens > LONG_PROMPT_THRESHOLD) flags.push('long');
  if (request.speed === 'fast') flags.push('fast');
  if (request.inferenceGeo === 'us') flags.push('us');
  return flags.length > 0 ? `${modelId}${BUCKET_SEPARATOR}${flags.join(',')}` : modelId;
};

const parseBucket = (bucket: string): { modelId: string; flags: string[] } => {
  const [modelId, flags] = bucket.split(BUCKET_SEPARATOR);
  return { modelId, flags: flags?.split(',') ?? [] };
};

export const modelOfPriceBucket = (bucket: string): string => parseBucket(bucket).modelId;

export const calculateBucketCost = (bucket: string, tokens: ITokenCounts): number => {
  const { modelId, flags } = parseBucket(bucket);
  const key = findPricedKey(modelId);
  const pricing = (flags.includes('fast') && FAST_PRICING[key])
    || (flags.includes('long') && LONG_PROMPT_PRICING[key])
    || MODEL_PRICING[key];
  const cost = tokens.input * pricing.input
    + tokens.cacheCreation5m * pricing.cacheWrite5m
    + tokens.cacheCreation1h * pricing.cacheWrite1h
    + tokens.cacheRead * pricing.cacheRead
    + tokens.output * pricing.output;
  return (cost / 1_000_000) * (flags.includes('us') ? US_INFERENCE_MULTIPLIER : 1);
};

// --- Token formatting ---

export const formatTokenCount = (count: number): string => {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString();
};

export const formatTokenDetail = (count: number): string => {
  return count.toLocaleString();
};

export const formatCost = (cost: number): string => {
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  if (cost >= 1_000) return `$${cost.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  return `$${cost.toFixed(2)}`;
};
