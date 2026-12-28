export type TRestoreBlock = 'running' | 'folder-missing';

export interface IRestorableConversation {
  tabId: string;
  workspaceId: string;
  workspaceName: string;
  tabName: string;
  cwd: string | null;
  lastPrompt: string | null;
  lastActiveAt: number;
  /** Why it can't be restored right now. */
  blockedBy?: TRestoreBlock;
  isRestoring?: boolean;
}

export interface IRestoreState {
  items: IRestorableConversation[];
  /** The question was answered since the server started. */
  isAnswered: boolean;
}
