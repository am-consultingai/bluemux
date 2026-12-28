import { updateTabAgentSessionId, updateTabClaudeResume } from '@/lib/layout-store';
import { getProviderByPanelType } from '@/lib/providers';
import { claudeProvider } from '@/lib/providers/claude';
import type { IAgentProvider } from '@/lib/providers/types';
import { getStatusManager } from '@/lib/status-manager';
import type { ITab } from '@/types/terminal';

/** Claude is resumed in a terminal tab, so that is what a request without another agent's panel means. */
export const getResumeProvider = (panelType: string | undefined): IAgentProvider | null =>
  !panelType || panelType === 'terminal' ? claudeProvider : getProviderByPanelType(panelType);

export const saveResumeTarget = async (tab: ITab, provider: IAgentProvider, sessionId: string): Promise<void> => {
  if (provider.id !== claudeProvider.id) {
    provider.writeSessionId(tab, sessionId);
    await updateTabAgentSessionId(tab.sessionName, provider, sessionId);
    return;
  }
  tab.claudeResume = { sessionId, cwd: tab.cwd ?? null, isAutomatic: true };
  await updateTabClaudeResume(tab.sessionName, tab.claudeResume);
  getStatusManager().expectResume(tab.id);
};
