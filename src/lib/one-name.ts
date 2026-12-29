import { getConfig } from '@/lib/config-store';
import { collectAllTabs, parseSessionName, readLayoutFile, renameTabInPane, resolveLayoutFile } from '@/lib/layout-store';
import { collectPanes } from '@/lib/layout-tree';
import { getWorkspaceById, renameWorkspace } from '@/lib/workspace-store';

/** The setting covers the workspace, its tab and the Claude in it. */
export const isOneNameOn = async (): Promise<boolean> => (await getConfig()).syncTabNames !== false;

/** With several tabs, a workspace has a name of its own. */
const findOnlyTab = async (workspaceId: string): Promise<{ paneId: string; tabId: string; name: string } | null> => {
  const layout = await readLayoutFile(resolveLayoutFile(workspaceId));
  if (!layout || collectAllTabs(layout.root).length !== 1) return null;
  const pane = collectPanes(layout.root).find(({ tabs }) => tabs.length === 1);
  return pane ? { paneId: pane.id, tabId: pane.tabs[0].id, name: pane.tabs[0].name } : null;
};

/** The workspace was renamed. Returns the tab that has the name now, whose Claude is still to be told. */
export const passNameToTab = async (workspaceId: string, name: string): Promise<string | null> => {
  if (!await isOneNameOn()) return null;
  const tab = await findOnlyTab(workspaceId);
  if (!tab) return null;
  await renameTabInPane(workspaceId, tab.paneId, tab.tabId, name);
  return tab.tabId;
};

/** A tab or the Claude in it was renamed. */
export const passNameToWorkspace = async (workspaceId: string, name: string): Promise<void> => {
  if (!name || !await isOneNameOn() || !await findOnlyTab(workspaceId)) return;
  const workspace = await getWorkspaceById(workspaceId);
  if (workspace && workspace.name !== name) await renameWorkspace(workspaceId, name);
};

export const passNameToWorkspaceOf = async (tmuxSession: string, name: string): Promise<void> => {
  const parsed = parseSessionName(tmuxSession);
  if (parsed) await passNameToWorkspace(parsed.wsId, name);
};
