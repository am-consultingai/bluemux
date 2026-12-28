import type { IContextUsage } from '@/types/context-usage';

const MIN_SHOWN_PERCENT = 10;
const WARN_PERCENT = 50;
const DANGER_PERCENT = 80;

export const formatTokens = (count: number): string => {
  if (count >= 999_500) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  return count >= 1_000 ? `${Math.round(count / 1_000)}K` : String(count);
};

export const getContextPercent = ({ tokens, window, compactsAt }: IContextUsage): number =>
  Math.min(100, Math.round((tokens / (compactsAt ?? window)) * 100));

export const getContextColor = (context: IContextUsage): string => {
  const percent = getContextPercent(context);
  if (percent >= DANGER_PERCENT) return 'text-ui-red';
  return percent >= WARN_PERCENT ? 'text-ui-amber' : 'text-muted-foreground';
};

export const isWorthShowing = (context: IContextUsage | null | undefined): context is IContextUsage =>
  !!context && getContextPercent(context) >= MIN_SHOWN_PERCENT;

export const isSameContext = (a: IContextUsage | null | undefined, b: IContextUsage | null): boolean =>
  (a ?? null) === b || (!!a && !!b
    && formatTokens(a.tokens) === formatTokens(b.tokens) && a.window === b.window && a.compactsAt === b.compactsAt);
