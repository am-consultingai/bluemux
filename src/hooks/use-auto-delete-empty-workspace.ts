import { useEffect } from 'react';
import useWorkspaceStore from '@/hooks/use-workspace-store';

/** The id is that of the emptied workspace, which isn't always the one in use. */
export const useAutoDeleteEmptyWorkspace = (
  workspaceId: string | null,
  isEmpty: boolean,
  clearLayout: () => void,
) => {
  useEffect(() => {
    if (!isEmpty || !workspaceId) return;

    const { workspaces, deleteWorkspace, removeWorkspace, markPendingDelete, unmarkPendingDelete } =
      useWorkspaceStore.getState();

    clearLayout();
    markPendingDelete(workspaceId);

    if (workspaces.length > 1) {
      removeWorkspace(workspaceId);
      deleteWorkspace(workspaceId).finally(() => unmarkPendingDelete(workspaceId));
    } else {
      deleteWorkspace(workspaceId)
        .then(() => removeWorkspace(workspaceId))
        .finally(() => unmarkPendingDelete(workspaceId));
    }
  }, [workspaceId, isEmpty, clearLayout]);
};
