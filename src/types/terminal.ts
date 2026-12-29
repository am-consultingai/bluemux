import type { TCliState } from '@/types/timeline';

export type TConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'session-ended';

export type TDisconnectReason = 'max-connections' | 'pty-error' | 'session-not-found' | 'reconnect-exhausted' | null;

export type TPanelType = 'terminal' | 'codex-cli' | 'agent-sessions' | 'web-browser' | 'diff';
export type TDiffViewMode = 'split' | 'unified';
export type TDiffTab = 'changes' | 'history';

export interface IDiffSettings {
  activeTab?: TDiffTab;
  viewMode?: TDiffViewMode;
  panelOpen?: boolean;
  panelSize?: number;
}

export interface IAgentState {
  providerId: string;
  sessionId: string | null;
  jsonlPath: string | null;
  summary: string | null;
}

/** The conversation to reopen when the tab's tmux session is gone, as after a reboot. */
export interface IClaudeResume {
  sessionId: string;
  /** The folder the conversation belongs to; `claude --resume` only finds it from there. */
  cwd: string | null;
  /** Its terminal was gone at a server start. Not forgotten until it is reopened or replaced. */
  isWaiting?: boolean;
}

export interface ITab {
  id: string;
  sessionName: string;
  name: string;
  order: number;
  title?: string;
  cwd?: string;
  panelType?: TPanelType;
  agentState?: IAgentState;
  /** The conversation the name comes from. Missing if the user gave it to the tab. */
  nameFrom?: string;
  /** The Claude that runs, or last ran, in a terminal tab. */
  claudeResume?: IClaudeResume;
  lastUserMessage?: string | null;
  lastCommand?: string | null;
  cliState?: TCliState;
  dismissedAt?: number | null;
  hasOpenQuestion?: boolean;
  webUrl?: string | null;
  terminalRatio?: number;
  terminalCollapsed?: boolean;
}

export interface ISplitNode {
  type: 'split';
  orientation: 'horizontal' | 'vertical';
  ratio: number;
  children: [TLayoutNode, TLayoutNode];
}

export interface IPaneNode {
  type: 'pane';
  id: string;
  tabs: ITab[];
  activeTabId: string | null;
}

export type TLayoutNode = ISplitNode | IPaneNode;

export interface ILayoutData {
  root: TLayoutNode;
  activePaneId: string | null;
  diffSettings?: IDiffSettings;
  updatedAt: string;
}

export interface IWorkspace {
  id: string;
  name: string;
  directories: string[];
  groupId?: string | null;
}

export interface IWorkspaceGroup {
  id: string;
  name: string;
  collapsed?: boolean;
}

export interface IWorkspacesData {
  workspaces: IWorkspace[];
  groups?: IWorkspaceGroup[];
  activeWorkspaceId?: string;
  /** Folders workspaces were created in, newest first. */
  recentDirectories?: string[];
  sidebarCollapsed: boolean;
  sidebarWidth: number;
  updatedAt: string;
}
