import { isAgentTab } from '@/lib/is-agent-tab';
import type { ITabState } from '@/hooks/use-tab-store';
import type { ITab, TPanelType } from '@/types/terminal';
import type { TCliState } from '@/types/timeline';

const REPORTED_STATUSES = ['needs-input', 'busy', 'ready-for-review'] as const;

export type TReportedStatus = typeof REPORTED_STATUSES[number];
export type TReportedCounts = Record<TReportedStatus, number>;

/** The status a tab adds to its workspace's badges, or null when it only shows its own small icon. */
export const getReportedStatus = (
  tab: { panelType?: TPanelType; liveAgent?: boolean; cliState: TCliState },
): TReportedStatus | null =>
  isAgentTab(tab.panelType, tab.liveAgent)
    ? REPORTED_STATUSES.find((status) => status === tab.cliState) ?? null
    : null;

export const countReportedStatuses = (statuses: (TReportedStatus | null)[]): TReportedCounts => {
  const counts: TReportedCounts = { 'needs-input': 0, busy: 0, 'ready-for-review': 0 };
  for (const status of statuses) {
    if (status) counts[status]++;
  }
  return counts;
};

export interface IWorkspaceTab {
  tabId: string;
  panelType?: TPanelType;
  /** Missing until the server has sent the tab's status. */
  state?: ITabState;
}

/**
 * The layout decides which tabs exist. The status store can still hold tabs that were closed while it was
 * disconnected, so it is only used before the layout is known.
 */
export const listWorkspaceTabs = (
  states: Record<string, ITabState>,
  workspaceId: string,
  layoutTabs?: ITab[],
  tabOrder: string[] = [],
): IWorkspaceTab[] => {
  if (layoutTabs) {
    return layoutTabs.map((tab) => ({
      tabId: tab.id,
      panelType: tab.panelType ?? states[tab.id]?.panelType,
      state: states[tab.id],
    }));
  }

  const tabIds = new Set(Object.keys(states).filter((tabId) => states[tabId].workspaceId === workspaceId));
  const ordered = new Set([...tabOrder.filter((tabId) => tabIds.has(tabId)), ...tabIds]);
  return [...ordered].map((tabId) => ({ tabId, panelType: states[tabId].panelType, state: states[tabId] }));
};

export const getTabReportedStatus = ({ panelType, state }: IWorkspaceTab): TReportedStatus | null =>
  state ? getReportedStatus({ ...state, panelType }) : null;
