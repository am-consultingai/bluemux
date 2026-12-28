import { describe, expect, it } from 'vitest';
import { calculateBucketCost, formatModelDisplayName, modelOfPriceBucket, normalizeModelName, priceBucketFor } from '@/lib/claude-tokens';

const M = 1_000_000;
const NONE = { input: 0, output: 0, cacheRead: 0, cacheCreation5m: 0, cacheCreation1h: 0 };
const tokens = (overrides: Partial<typeof NONE>) => ({ ...NONE, ...overrides });

const ratesOf = (bucket: string) => [
  calculateBucketCost(bucket, tokens({ input: M })),
  calculateBucketCost(bucket, tokens({ cacheCreation5m: M })),
  calculateBucketCost(bucket, tokens({ cacheCreation1h: M })),
  calculateBucketCost(bucket, tokens({ cacheRead: M })),
  calculateBucketCost(bucket, tokens({ output: M })),
].map((rate) => Number(rate.toFixed(4)));

describe('calculateBucketCost', () => {
  // input, 5m write, 1h write, cache read, output; from the public pricing page, 2026-12-28
  it.each([
    ['claude-fable-5-2', [8, 10, 16, 0.2, 40]],
    ['claude-mythos-5-2', [8, 10, 16, 0.2, 40]],
    ['claude-fable-5-1', [10, 12.5, 20, 0.25, 50]],
    ['claude-mythos-5-1', [10, 12.5, 20, 0.25, 50]],
    ['claude-fable-5', [10, 12.5, 20, 1, 50]],
    ['claude-mythos-5', [10, 12.5, 20, 1, 50]],
    ['claude-opus-5-6', [4, 5, 8, 0.2, 20]],
    ['claude-opus-5-5', [4, 5, 8, 0.2, 20]],
    ['claude-opus-5', [5, 6.25, 10, 0.5, 25]],
    ['claude-opus-4-8', [5, 6.25, 10, 0.5, 25]],
    ['claude-opus-4-5', [5, 6.25, 10, 0.5, 25]],
    ['claude-opus-4-1', [15, 18.75, 30, 1.5, 75]],
    ['claude-sonnet-5-6', [2, 2.5, 4, 0.1, 10]],
    ['claude-sonnet-5-5', [2, 2.5, 4, 0.1, 10]],
    ['claude-sonnet-5', [2, 2.5, 4, 0.2, 10]],
    ['claude-sonnet-4-6', [3, 3.75, 6, 0.3, 15]],
    ['claude-haiku-5-5', [0.1, 0.125, 0.2, 0.01, 0.5]],
    ['claude-3-5-sonnet-20241022', [3, 3.75, 6, 0.3, 15]],
    ['claude-3-5-haiku-20241022', [0.8, 1, 1.6, 0.08, 4]],
    ['claude-3-opus-20240229', [15, 18.75, 30, 1.5, 75]],
    ['claude-haiku-5-5#long', [0.5, 0.625, 1, 0.05, 2.5]],
    ['claude-haiku-4-5', [1, 1.25, 2, 0.1, 5]],
    ['claude-fable-5-2#fast', [16, 20, 32, 0.4, 80]],
    ['claude-opus-5-6#fast', [8, 10, 16, 0.4, 40]],
    ['claude-opus-5#fast', [10, 12.5, 20, 1, 50]],
    ['claude-opus-5-5#us', [4.4, 5.5, 8.8, 0.22, 22]],
  ])('prices %s', (bucket, rates) => {
    expect(ratesOf(bucket)).toEqual(rates);
  });

  it.each([
    'claude-haiku-4-5-20251001',
    'claude-haiku-4-5@20251001',
    'us.anthropic.claude-haiku-4-5-20251001-v1:0',
    'claude-haiku-4-5[1m]',
  ])('ignores the suffix of %s', (model) => {
    expect(ratesOf(model)).toEqual([1, 1.25, 2, 0.1, 5]);
    expect(normalizeModelName(model)).toBe('claude-haiku-4-5');
  });

  it('prices unlisted versions like the newest of the family, and unknown families like Sonnet', () => {
    expect(ratesOf('claude-opus-9')).toEqual(ratesOf('claude-opus-5-6'));
    expect(ratesOf('claude-haiku-6-1')).toEqual(ratesOf('claude-haiku-5-5'));
    expect(ratesOf('claude-novel-1')).toEqual(ratesOf('claude-sonnet-5-6'));
  });
});

describe('priceBucketFor', () => {
  const haiku = 'claude-haiku-5-5';

  it('uses the long-prompt rate only above 100,000 prompt tokens, counting cache tokens', () => {
    expect(priceBucketFor(haiku, tokens({ input: 1, cacheRead: 99_999, output: 5_000 }))).toBe(haiku);
    expect(priceBucketFor(haiku, tokens({ input: 1, cacheRead: 90_000, cacheCreation5m: 5_000, cacheCreation1h: 5_000 }))).toBe(`${haiku}#long`);
    expect(priceBucketFor('claude-opus-5-6', tokens({ input: 900_000 }))).toBe('claude-opus-5-6');
  });

  it('separates fast mode and US inference', () => {
    const bucket = priceBucketFor('claude-opus-5-6', NONE, { speed: 'fast', inferenceGeo: 'us' });
    expect(modelOfPriceBucket(bucket)).toBe('claude-opus-5-6');
    expect(ratesOf(bucket)[0]).toBe(8.8);
    expect(priceBucketFor('claude-opus-5-6', NONE, { speed: 'standard', inferenceGeo: 'global' })).toBe('claude-opus-5-6');
  });
});

describe('formatModelDisplayName', () => {
  it.each([
    ['claude-opus-5-6', 'Opus 5.6'],
    ['claude-opus-4-20250514', 'Opus 4'],
    ['claude-haiku-4-5-20251001', 'Haiku 4.5'],
    ['claude-fable-5-2', 'Fable 5.2'],
    ['gpt-5', 'gpt-5'],
  ])('%s → %s', (id, name) => {
    expect(formatModelDisplayName(id)).toBe(name);
  });
});
