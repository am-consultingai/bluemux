import { useTranslations } from 'next-intl';
import { Hourglass } from 'lucide-react';
import Spinner from '@/components/ui/spinner';
import type { TReportedCounts } from '@/lib/reported-status';

interface IWorkspaceStatusBadgesProps {
  counts: TReportedCounts;
  backgroundCount?: number;
}

const badgeClassName = 'inline-flex items-center gap-1 whitespace-nowrap text-xs leading-4';

const WorkspaceStatusBadges = ({ counts, backgroundCount = 0 }: IWorkspaceStatusBadgesProps) => {
  const t = useTranslations('terminal');

  return (
    <>
      {counts['needs-input'] > 0 && (
        <span className={`${badgeClassName} font-medium text-foreground`}>
          <span className="h-2 w-2 animate-pulse rounded-full bg-ui-amber" aria-hidden="true" />
          {t('badgeNeedsYou', { count: counts['needs-input'] })}
        </span>
      )}
      {counts.busy > 0 && (
        <span className={`${badgeClassName} text-muted-foreground`}>
          <Spinner className="h-2 w-2" />
          {t('badgeWorking', { count: counts.busy })}
        </span>
      )}
      {counts['ready-for-review'] > 0 && (
        <span className={`${badgeClassName} text-muted-foreground`}>
          <span className="h-2 w-2 animate-pulse rounded-full bg-claude-active" aria-hidden="true" />
          {t('badgeFinished', { count: counts['ready-for-review'] })}
        </span>
      )}
      {backgroundCount > 0 && (
        <span className={`${badgeClassName} text-muted-foreground/70`} title={t('badgeBackgroundHint')}>
          <Hourglass className="h-2.5 w-2.5" aria-hidden="true" />
          {t('badgeBackground', { count: backgroundCount })}
        </span>
      )}
    </>
  );
};

export default WorkspaceStatusBadges;
