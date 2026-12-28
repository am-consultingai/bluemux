import { collectAllTabs } from '@/lib/layout-tree';
import type { ILayoutData, ITab, TPanelType } from '@/types/terminal';

/** The kind of tab Claude had before it moved to terminal tabs. Still found in saved layouts and sent by the CLI. */
export const FORMER_CLAUDE_PANEL = 'claude-code';

type TFormerClaudeTab = Omit<ITab, 'panelType'> & {
  panelType?: string;
  claudeSessionId?: string | null;
  claudeJsonlPath?: string | null;
  claudeSummary?: string | null;
};

const toTerminalTab = (tab: TFormerClaudeTab): void => {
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
  for (const tab of collectAllTabs(layout.root) as TFormerClaudeTab[]) {
    if (tab.panelType === FORMER_CLAUDE_PANEL) toTerminalTab(tab);
  }
  return layout;
};

/** For panel types sent by the CLI or by a page that was loaded before the update. */
export const withoutClaudePanel = (panelType: string | undefined): TPanelType | undefined =>
  panelType === FORMER_CLAUDE_PANEL ? 'terminal' : panelType as TPanelType | undefined;
