import { collectAllTabs } from '@/lib/layout-tree';
import type { ILayoutData, ITab, TPanelType } from '@/types/terminal';

const toTerminalTab = (tab: ITab): void => {
  const sessionId = (tab.agentState?.providerId === 'claude' ? tab.agentState.sessionId : null) ?? tab.claudeSessionId;
  if (sessionId) tab.claudeResume = { sessionId, cwd: tab.cwd ?? null };

  tab.panelType = 'terminal';
  delete tab.agentState;
  delete tab.claudeSessionId;
  delete tab.claudeJsonlPath;
  delete tab.claudeSummary;
  delete tab.terminalRatio;
  delete tab.terminalCollapsed;
};

/** Claude used to have its own kind of tab. Those saved by earlier versions become terminal tabs. */
export const convertClaudeTabs = (layout: ILayoutData): ILayoutData => {
  for (const tab of collectAllTabs(layout.root)) {
    if (tab.panelType === 'claude-code') toTerminalTab(tab);
  }
  return layout;
};

/** For panel types sent by the CLI or by a page that was loaded before the update. */
export const withoutClaudePanel = <T extends string | undefined>(panelType: T): T | TPanelType =>
  panelType === 'claude-code' ? 'terminal' : panelType;
