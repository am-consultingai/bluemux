import useTabStore from '@/hooks/use-tab-store';
import WorkspaceStatusBadges from '@/components/features/workspace/workspace-status-badges';
import { countReportedStatuses, getTabReportedStatus, hasQuietBackgroundWork, listWorkspaceTabs } from '@/lib/reported-status';
import { cn } from '@/lib/utils';
import type { ITab } from '@/types/terminal';

interface IGroupStatusBadgesProps {
  workspaces: { id: string; tabs?: ITab[] }[];
  className?: string;
  onClick: () => void;
}

/** Stands in for the workspaces of a collapsed group, so that one waiting for the user isn't hidden. */
const GroupStatusBadges = ({ workspaces, className, onClick }: IGroupStatusBadgesProps) => {
  const states = useTabStore((state) => state.tabs);
  const entries = workspaces.flatMap(({ id, tabs }) => listWorkspaceTabs(states, id, tabs));
  const counts = countReportedStatuses(entries.map(getTabReportedStatus));
  const backgroundCount = entries.filter(hasQuietBackgroundWork).length;

  if (backgroundCount === 0 && Object.values(counts).every((count) => count === 0)) return null;

  return (
    <button
      type="button"
      className={cn(
        'flex w-full flex-wrap items-center gap-x-2 text-left',
        counts['needs-input'] > 0 && 'bg-ui-amber/10',
        className,
      )}
      onClick={onClick}
    >
      <WorkspaceStatusBadges counts={counts} backgroundCount={backgroundCount} />
    </button>
  );
};

export default GroupStatusBadges;
