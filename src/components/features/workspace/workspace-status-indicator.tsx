import { memo, useMemo } from 'react';
import { GitCompareArrows, Globe } from 'lucide-react';
import { useTranslations } from 'next-intl';
import useTabStore, { selectTabDisplayStatus } from '@/hooks/use-tab-store';
import { WorkspaceContextSize } from '@/components/features/workspace/context-size';
import ProcessIcon from '@/components/icons/process-icon';
import WorkspaceStatusBadges from '@/components/features/workspace/workspace-status-badges';
import { countReportedStatuses, getTabReportedStatus, listWorkspaceTabs } from '@/lib/reported-status';
import { isAgentTab } from '@/lib/is-agent-tab';
import type { TTabDisplayStatus, TTerminalStatus } from '@/types/status';
import type { ITab, TPanelType } from '@/types/terminal';

interface IWorkspaceStatusIndicatorProps {
  workspaceId: string;
  tabs?: ITab[];
}

const DotByStatus = ({ status, panelType, liveAgent, terminalStatus, process }: { status: TTabDisplayStatus; panelType?: TPanelType; liveAgent?: boolean; terminalStatus?: TTerminalStatus; process?: string | null }) => {
  let inner: React.ReactNode;

  if (isAgentTab(panelType, liveAgent)) {
    if (status === 'unknown') {
      inner = <span className="h-2 w-2 rounded-full bg-muted-foreground/50" aria-hidden="true" />;
    } else {
      inner = <span className="h-2 w-2 rounded-full border border-muted-foreground/40" aria-hidden="true" />;
    }
  } else if (panelType === 'web-browser') {
    inner = <Globe className="h-2.5 w-2.5 text-muted-foreground/50" aria-hidden="true" />;
  } else if (panelType === 'diff') {
    inner = <GitCompareArrows className="h-2.5 w-2.5 text-muted-foreground/50" aria-hidden="true" />;
  } else {
    const colorClass =
      terminalStatus === 'server' ? 'text-ui-green'
      : terminalStatus === 'running' ? 'text-ui-blue'
      : 'text-muted-foreground/50';
    inner = <ProcessIcon process={process} className={`h-2.5 w-2.5 ${colorClass}`} />;
  }

  return (
    <span className="flex h-3 w-3 items-center justify-center">
      {inner}
    </span>
  );
};

const WorkspaceStatusIndicator = ({ workspaceId, tabs: layoutTabs }: IWorkspaceStatusIndicatorProps) => {
  const t = useTranslations('terminal');
  const wsConnected = useTabStore((state) => state.statusWsConnected);
  const tabs = useTabStore((state) => state.tabs);
  const tabOrder = useTabStore((state) => state.tabOrders[workspaceId]);
  const tabEntries = useMemo(
    () => listWorkspaceTabs(tabs, workspaceId, layoutTabs, tabOrder),
    [tabs, tabOrder, workspaceId, layoutTabs],
  );
  const counts = useMemo(() => countReportedStatuses(tabEntries.map(getTabReportedStatus)), [tabEntries]);

  if (wsConnected && tabEntries.length === 0) return null;

  const names = new Map(layoutTabs?.map((tab) => [tab.id, tab.name]));
  const quietTabs = tabEntries.filter((tab) => !getTabReportedStatus(tab));

  return (
    <>
      {counts['needs-input'] > 0 && (
        <span
          className="pointer-events-none absolute inset-0 bg-ui-amber/10 before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-ui-amber [[aria-current=true]_&]:hidden"
          aria-hidden="true"
        />
      )}
      <span className="mt-1 flex min-h-4 flex-wrap items-center gap-x-2">
        <WorkspaceStatusBadges counts={counts} />
        {quietTabs.length > 0 && (
          <span className="flex h-3 items-center gap-0.5" role="img" aria-label={t('tabStatus')}>
            {quietTabs.map(({ tabId, panelType, state }) => (
              <DotByStatus
                key={tabId}
                status={selectTabDisplayStatus(tabs, tabId)}
                panelType={panelType}
                liveAgent={state?.liveAgent}
                terminalStatus={state?.terminalStatus}
                process={state?.currentProcess}
              />
            ))}
          </span>
        )}
        <WorkspaceContextSize
          tabs={tabEntries.map(({ tabId, state }) => ({ tabId, name: names.get(tabId) ?? '', context: state?.context }))}
        />
      </span>
    </>
  );
};

export default memo(WorkspaceStatusIndicator);
