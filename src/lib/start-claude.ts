import { useLayoutStore } from '@/hooks/use-layout';
import useConfigStore from '@/hooks/use-config-store';
import useTabStore from '@/hooks/use-tab-store';
import { buildClaudeLaunchCommand } from '@/lib/providers/claude/client';
import type { ITab } from '@/types/terminal';

export const buildClaudeCommand = (workspaceId: string | null, resumeSessionId: string | null = null, name?: string): string =>
  buildClaudeLaunchCommand({
    workspaceId,
    dangerouslySkipPermissions: useConfigStore.getState().dangerouslySkipPermissions,
    resumeSessionId,
    name,
  });

/** For a terminal in front, whose name the conversation takes if the user gave it one. */
export const buildClaudeResumeCommand = (workspaceId: string | null, sessionId: string, tab: ITab | undefined): string => {
  const isOwnName = !!tab?.name && !tab.nameFrom && useConfigStore.getState().syncTabNames;
  const name = isOwnName ? tab.name.replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, 100) : '';
  return buildClaudeCommand(workspaceId, sessionId, name || undefined);
};

/**
 * Always a new tab: a terminal the user works in may hold a half-typed command or a running program.
 * The server puts `input` at Claude's prompt once it is there.
 */
export const startClaudeInNewTab = async (paneId: string, input?: string): Promise<ITab | null> => {
  const { workspaceId, createTabInPane } = useLayoutStore.getState();
  const tab = await createTabInPane(paneId, 'terminal', buildClaudeCommand(workspaceId), undefined, input);
  if (tab) useTabStore.getState().initTab(tab.id, { panelType: 'terminal', workspaceId: workspaceId ?? '' });
  return tab;
};

/** Leaves the text at the prompt of the Claude in this tab, or of a new one if that isn't possible. */
export const askClaude = async (paneId: string, tabId: string, text: string): Promise<void> => {
  const res = await fetch('/api/status/agent-input', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tabId, text }),
  }).catch(() => null);
  if (!res?.ok) await startClaudeInNewTab(paneId, text);
};
