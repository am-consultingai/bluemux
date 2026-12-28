import type { IWorkspace, IWorkspaceGroup } from '@/types/terminal';

export const getVisuallyOrderedWorkspaces = (
  workspaces: IWorkspace[],
  groups: IWorkspaceGroup[],
): IWorkspace[] => {
  const validGroupIds = new Set(groups.map((g) => g.id));
  const byGroup = new Map<string, IWorkspace[]>();
  const ungrouped: IWorkspace[] = [];

  for (const ws of workspaces) {
    const gid = ws.groupId ?? null;
    if (gid && validGroupIds.has(gid)) {
      const list = byGroup.get(gid) ?? [];
      list.push(ws);
      byGroup.set(gid, list);
    } else {
      ungrouped.push(ws);
    }
  }

  const ordered: IWorkspace[] = [];
  for (const g of groups) {
    const list = byGroup.get(g.id);
    if (list) ordered.push(...list);
  }
  ordered.push(...ungrouped);
  return ordered;
};

/** The workspace to show after closing one: the next that isn't being closed too, otherwise the previous. */
export const findNeighborWorkspace = (
  workspaces: IWorkspace[],
  closingId: string,
  pendingDeleteIds: Set<string>,
): IWorkspace | undefined => {
  const index = workspaces.findIndex((w) => w.id === closingId);
  const isAvailable = (w: IWorkspace) => !pendingDeleteIds.has(w.id);
  return workspaces.slice(index + 1).find(isAvailable)
    ?? workspaces.slice(0, Math.max(index, 0)).reverse().find(isAvailable);
};
