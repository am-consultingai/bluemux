import { expect, it } from 'vitest';
import { formatTokens, getContextColor, getContextPercent, isSameContext, isWorthShowing } from '@/lib/context-display';

const context = (tokens: number, extra = {}) => ({ tokens, window: 1_000_000, ...extra });

it.each([[0, '0'], [950, '950'], [1_500, '2K'], [312_400, '312K'], [999_499, '999K'], [999_500, '1M'], [1_000_000, '1M'], [14_730_000, '14.7M'], [807_000_000, '807M']])('%i is %s', (count, text) => {
  expect(formatTokens(count)).toBe(text);
});

it.each([
  [context(94_000), false, 'text-muted-foreground'],
  [context(312_000), true, 'text-muted-foreground'],
  [context(500_000), true, 'text-ui-amber'],
  [context(800_000), true, 'text-ui-red'],
  [context(312_000, { compactsAt: 400_000 }), true, 'text-ui-amber'],
  [context(380_000, { compactsAt: 400_000 }), true, 'text-ui-red'],
])('%o: shown %s, %s', (value, isShown, color) => {
  expect([isWorthShowing(value), getContextColor(value)]).toEqual([isShown, color]);
});

it('never shows more than full, and nothing when unknown', () => {
  expect(getContextPercent(context(450_000, { compactsAt: 400_000 }))).toBe(100);
  expect([isWorthShowing(null), isWorthShowing(undefined)]).toEqual([false, false]);
});

it('is the same as long as the display is', () => {
  expect(isSameContext(context(312_100), context(312_300))).toBe(true);
  expect(isSameContext(context(312_100), context(313_300))).toBe(false);
  expect(isSameContext(context(1), null)).toBe(false);
  expect(isSameContext(undefined, null)).toBe(true);
});
