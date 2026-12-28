import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import Spinner from '@/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import useConfigStore from '@/hooks/use-config-store';
import useTabStore from '@/hooks/use-tab-store';
import { formatTokens, getContextColor, getContextPercent, isWorthShowing } from '@/lib/context-display';
import { cn } from '@/lib/utils';
import type { IContextUsage, ISessionUsage } from '@/types/context-usage';

const TOOLTIP_DELAY_MS = 300;

const ContextText = ({ context }: { context: IContextUsage }) => {
  const t = useTranslations('session.context');
  return (
    <>
      {t('fill', {
        used: formatTokens(context.tokens),
        window: formatTokens(context.window),
        percent: getContextPercent(context),
      })}
      {context.compactsAt && <> · {t('compactsAt', { limit: formatTokens(context.compactsAt) })}</>}
    </>
  );
};

const SessionTokens = ({ tabId }: { tabId: string }) => {
  const t = useTranslations('session.context');
  const [usage, setUsage] = useState<ISessionUsage | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/status/usage?tabId=${encodeURIComponent(tabId)}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then(setUsage)
      .catch(() => {});
    return () => controller.abort();
  }, [tabId]);

  if (usage === null) return null;
  if (!usage) return <Spinner className="h-3 w-3" />;
  return (
    <span>
      {t('used', {
        input: formatTokens(usage.input),
        output: formatTokens(usage.output),
        cache: formatTokens(usage.cacheRead),
      })}
    </span>
  );
};

/** On a tab. Gives way to the name: what doesn't fit beside it wraps into a line that is cut off. */
export const TabContextSize = ({ tabId }: { tabId: string }) => {
  const isShown = useConfigStore((s) => s.showContextSize);
  const context = useTabStore((s) => s.tabs[tabId]?.context);
  if (!isShown || !isWorthShowing(context)) return null;

  return (
    <TooltipProvider delay={TOOLTIP_DELAY_MS}>
      <Tooltip>
        <TooltipTrigger
          render={<span />}
          data-context-size={tabId}
          className={cn('shrink-0 text-[10px] tabular-nums', getContextColor(context))}
        >
          {formatTokens(context.tokens)}
        </TooltipTrigger>
        <TooltipContent side="bottom" className="flex-col items-start gap-0.5">
          <span><ContextText context={context} /></span>
          <SessionTokens tabId={tabId} />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

interface IWorkspaceContextSizeProps {
  tabs: { tabId: string; name: string; context: IContextUsage | null | undefined }[];
}

/** On a workspace: the fullest of its Claudes. */
export const WorkspaceContextSize = ({ tabs }: IWorkspaceContextSizeProps) => {
  const isShown = useConfigStore((s) => s.showContextSize);
  const known = tabs.flatMap(({ context, ...tab }) => (context ? [{ ...tab, context }] : []))
    .sort((a, b) => getContextPercent(b.context) - getContextPercent(a.context));
  const fullest = known[0]?.context;
  if (!isShown || !isWorthShowing(fullest)) return null;

  return (
    <TooltipProvider delay={TOOLTIP_DELAY_MS}>
      <Tooltip>
        <TooltipTrigger
          render={<span />}
          className={cn('ml-auto text-[11px] leading-4 tabular-nums', getContextColor(fullest))}
        >
          {formatTokens(fullest.tokens)} / {formatTokens(fullest.window)}
        </TooltipTrigger>
        <TooltipContent side="right" className="flex-col items-start gap-0.5">
          {known.map(({ tabId, name, context }) => (
            <span key={tabId}>{name && `${name}: `}<ContextText context={context} /></span>
          ))}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
