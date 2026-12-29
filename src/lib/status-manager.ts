import { WebSocket } from 'ws';
import { getWorkspaces } from '@/lib/workspace-store';
import { readLayoutFile, resolveLayoutFile, collectAllTabs, updateTabCliStatus, updateTabAgentSummary, updateTabAgentState, updateTabClaudeResume, followClaudeName, forgetWaitingClaude, saveTabFolders, parseSessionName, setLayoutReconciler } from '@/lib/layout-store';
import { getAllPanesInfo, getListeningPorts, SAFE_SHELLS, getPaneTitle, getSessionCwd, getSessionPanePid, getPaneCurrentCommand, pasteText } from '@/lib/tmux';
import { getChildPids, getProcessCwds } from '@/lib/process-utils';
import { getProvider, getProviderByPanelType } from '@/lib/providers/registry';
import { detectAnyActiveSession } from '@/lib/providers/session-scan';
import type { IAgentProvider } from '@/lib/providers/types';
import type { IAgentHookMetaPatch, TAgentWorkStateEvent } from '@/lib/providers/types';
import { deriveAgentCliState } from '@/lib/agent-state-transition';
import { cwdToProjectPath, findClaudeTranscript } from '@/lib/session-list';
import { isSameContext } from '@/lib/context-display';
import { typeRename } from '@/lib/claude-rename';
import { endsWithQuestion } from '@/lib/ends-with-question';
import { getConfig } from '@/lib/config-store';
import { passNameToWorkspaceOf } from '@/lib/one-name';
import { getLastKeyAt, giveToTerminal, onNextKey } from '@/lib/terminal-input-gate';
import { readContextUsage } from '@/lib/providers/claude/context-usage';
import { readSessionStats } from '@/lib/session-stats';
import { claudeProvider } from '@/lib/providers/claude';
import { readLastPrompt } from '@/lib/providers/claude/last-prompt';
import { LiveClaudeSessions, type ILiveClaudeSession } from '@/lib/providers/claude/live-sessions';
import { formatTabTitle } from '@/lib/tab-title';
import { createRateLimitsWatcher } from '@/lib/rate-limits-watcher';
import { createLogger } from '@/lib/logger';
import { capturePaneAtWidth } from '@/lib/capture-at-width';
import { isCodexTuiReadyContent } from '@/lib/codex-tui-ready-detector';
import { CODEX_PROVIDER_ID } from '@/lib/providers/codex';
import { findCodexSessionById } from '@/lib/providers/codex/session-detection';
import { cacheCodexRateLimitsFromJsonl } from '@/lib/codex-rate-limits-cache';
import { parsePermissionOptions } from '@/lib/permission-prompt';
import type { IPaneInfo } from '@/lib/tmux';
import type { ITab, TPanelType } from '@/types/terminal';
import type { TCliState } from '@/types/timeline';
import type { ICurrentAction, TTerminalStatus, ITabStatusEntry, IClientTabStatusEntry, IStatusUpdateMessage, IRateLimitsCache, TEventName, ILastEvent } from '@/types/status';
import type { ISessionHistoryEntry } from '@/types/session-history';
import { addSessionHistoryEntry, updateSessionHistoryDismissedAt } from '@/lib/session-history';
import webpush from 'web-push';
import { getSubscriptions, removeSubscription, isAnyDeviceVisible } from '@/lib/push-subscriptions';
import { getVAPIDKeys } from '@/lib/vapid-keys';
import { nanoid } from 'nanoid';
import fs from 'fs/promises';
import { watch, type FSWatcher } from 'fs';

const log = createLogger('status');
const hookLog = createLogger('hooks');

const entryAgentFields = (
  provider: IAgentProvider | null,
  tab: ITab,
  jsonlPath: string | null | undefined,
): { agentProviderId?: string; agentSessionId: string | null; agentSummary: string | null } => ({
  agentProviderId: provider?.id,
  agentSummary: provider?.readSummary(tab) ?? null,
  agentSessionId: provider?.sessionIdFromJsonlPath(jsonlPath ?? null)
    ?? provider?.readSessionId(tab)
    ?? null,
});

// Notification hook의 notification_type 중 권한 요청류만 needs-input으로 전환.
// idle_prompt(응답 후 60s idle 알람), computer_use_*, elicitation_*, auth_success 등은 상태 변경 없이 무시한다.
const INPUT_REQUESTING_NOTIFICATION_TYPES = new Set(['permission_prompt', 'worker_permission_prompt']);

const COMPACT_STALE_MS = 60_000;

const POLL_INTERVAL_SMALL = 30_000;
const POLL_INTERVAL_MEDIUM = 45_000;
const POLL_INTERVAL_LARGE = 60_000;
const TAB_COUNT_MEDIUM = 11;
const TAB_COUNT_LARGE = 21;
const BUSY_STUCK_MS = 10 * 60 * 1000;
const AGENT_LAUNCH_GRACE_MS = 5_000;
const AGENT_GUARDED_STATES: Set<TCliState> = new Set(['busy', 'idle', 'needs-input', 'ready-for-review']);
// tmux set-titles emits "<cmd>|<path>" once a shell takes over the pane.
// An agent CLI normally writes its own title (no pipe), so this regex
// distinguishes "agent gone" from "agent rewrote title" without a process call.
const SHELL_TITLE_RE = /^[^|]+\|[^|]+$/;
const PROCESS_RETRY_COUNT = 3;
const JSONL_WATCH_DEBOUNCE_MS = 100;
const UNFINISHED_STATES: Set<TCliState> = new Set(['busy', 'needs-input', 'unknown']);
const TURN_END_READ_ATTEMPTS = 3;
// Long enough to tell leaving Claude from a shutdown that ends Claude before this server
const LEFT_CLAUDE_AFTER_MS = 30_000;
const RESUMING_MS = 60_000;
const CONTEXT_READ_INTERVAL_MS = 5_000;
const QUIET_BEFORE_TYPING_MS = 3_000;
const RENAME_ANSWER_MS = 10_000;
const NAME_SETTLES_MS = 1_000;
// Claude reports being idle slightly before its prompt takes input
const PROMPT_READY_DELAY_MS = 300;
const PROMPT_READY_WITHOUT_FILE_MS = 5_000;
const PROMPT_READ_ATTEMPTS = 5;
const TRANSCRIPT_READ_DELAY_MS = 300;
// A prompt is stamped when it is sent, just before Claude reports being busy
const PROMPT_LEAD_MS = 5_000;
/** After its stop hook, an agent may still be writing the reply. */
const REPLY_WRITTEN_MS = 500;
const LAUNCH_READY_POLL_DELAYS_MS = [700, 1_500, 3_000, 5_000, 8_000] as const;

const g = globalThis as unknown as { __ptStatusManager?: StatusManager };

/** What was last seen of a Claude that was started by hand in a terminal tab. */
interface ILiveTab {
  session: ILiveClaudeSession;
  panePid: number | null;
  turnStartedAt: number;
  turnEndedAt: number;
  /** Prompts from before this belong to an earlier turn. */
  promptsSince: number;
  contextReadAt: number;
  contextReadId: number;
  /** The name the user gave the tab, until Claude has it. */
  pendingName: string | null;
  tabRenamedAt: number;
  /** When bluemux pressed Enter on a rename that Claude hasn't answered yet. */
  renameSentAt: number;
  /** The name typed last, which Claude may not have yet. */
  typedName: string | null;
  sessionSince: number;
  isTypingName: boolean;
  renameTimer: ReturnType<typeof setTimeout> | null;
  /** The read put off because the last one was a moment ago. */
  contextTimer: ReturnType<typeof setTimeout> | null;
  /** Observations are handled one after another, because some wait for the transcript. */
  queue: Promise<void>;
}

/** Pids get reused. */
const processKey = ({ pid, startedAt }: ILiveClaudeSession): string => `${pid}:${startedAt}`;

const isTerminalPanel = (panelType: TPanelType | undefined): boolean => !panelType || panelType === 'terminal';

const providerOf = (entry: ITabStatusEntry): IAgentProvider | null =>
  getProviderByPanelType(entry.panelType) ?? (entry.liveAgent ? claudeProvider : null);

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

class StatusManager {
  private tabs = new Map<string, ITabStatusEntry>();
  private pollingTimer: ReturnType<typeof setInterval> | null = null;
  private currentInterval = 0;
  private clients = new Set<WebSocket>();
  private initialized = false;
  private rateLimitsWatcher: ReturnType<typeof createRateLimitsWatcher> | null = null;
  private lastRateLimits: IRateLimitsCache | null = null;
  private jsonlWatchers = new Map<string, { watcher: FSWatcher; jsonlPath: string; debounceTimer: ReturnType<typeof setTimeout> | null }>();
  private compactStaleTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private liveTabs = new Map<string, ILiveTab>();
  /** Tabs in which Claude is being resumed but hasn't appeared yet, and until when to expect it. */
  private resumingTabs = new Map<string, number>();
  /** Claude processes from before a tmux reset. They may take a moment to end, but no longer belong to a tab. */
  private endedProcesses = new Set<string>();
  private pendingInputs = new Map<string, string>();
  private liveSessions = new LiveClaudeSessions((tmuxSession, session) => {
    const tabId = this.findTabIdBySession(tmuxSession);
    if (tabId && !(session && this.endedProcesses.has(processKey(session)))) this.observeLiveSession(tabId, session);
  });

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    await this.scanAll({ isServerStart: true });
    this.startPolling();

    this.rateLimitsWatcher = createRateLimitsWatcher((data) => {
      this.lastRateLimits = data;
      this.broadcast({ type: 'rate-limits:update', data });
    });
    this.rateLimitsWatcher.start();
  }

  private async scanAll({ isServerStart = false } = {}): Promise<void> {
    const { workspaces } = await getWorkspaces();
    await this.liveSessions.refresh();
    const panesInfo = await getAllPanesInfo();
    for (const tabId of [...this.jsonlWatchers.keys()]) {
      this.stopJsonlWatch(tabId);
    }
    this.tabs.clear();
    this.liveTabs.clear();

    for (const ws of workspaces) {
      const layout = await readLayoutFile(resolveLayoutFile(ws.id));
      if (!layout) continue;

      const tabs = collectAllTabs(layout.root);
      for (const tab of tabs) {
        const paneInfo = panesInfo.get(tab.sessionName);
        const provider = getProviderByPanelType(tab.panelType);
        const detected = await this.readTabMetadata(paneInfo, provider, tab);
        const persisted: TCliState = (tab.cliState as TCliState | undefined) ?? 'idle';
        const cliState: TCliState = persisted === 'busy' ? 'unknown' : persisted;

        const { terminalStatus, listeningPorts } = provider
          ? { terminalStatus: 'idle' as const, listeningPorts: [] as number[] }
          : await this.detectTerminalStatus(paneInfo);
        const currentProcess = paneInfo?.command;
        const paneTitle = paneInfo ? `${paneInfo.command}|${paneInfo.path}` : undefined;
        // lastEvent는 메모리 전용이라 재시작 시 유실. persisted needs-input 복원 시
        // 클라 ack가 seq=0과 매칭할 baseline이 필요하므로 합성한다.
        const syntheticLastEvent: ILastEvent | null = cliState === 'needs-input'
          ? { name: 'notification', at: Date.now(), seq: 0 }
          : null;
        this.tabs.set(tab.id, {
          cliState,
          workspaceId: ws.id,
          tabName: tab.name || (paneTitle ? formatTabTitle(paneTitle, tab.panelType) : ''),
          currentProcess,
          paneTitle,
          tmuxSession: tab.sessionName,
          panelType: tab.panelType,
          terminalStatus,
          listeningPorts,
          ...entryAgentFields(provider, tab, detected.jsonlPath),
          lastUserMessage: tab.lastUserMessage,
          lastAssistantMessage: detected.lastAssistantSnippet,
          currentAction: detected.currentAction,
          readyForReviewAt: cliState === 'ready-for-review' ? Date.now() : null,
          busySince: null,
          dismissedAt: tab.dismissedAt ?? null,
          hasOpenQuestion: !!tab.hasOpenQuestion && this.isSavedConversation(tab),
          jsonlPath: detected.jsonlPath,
          lastEvent: syntheticLastEvent,
          eventSeq: 0,
        });
        if ((cliState === 'needs-input' || cliState === 'unknown') && detected.jsonlPath) {
          this.startJsonlWatch(tab.id, detected.jsonlPath);
        }
        if (isTerminalPanel(tab.panelType)) {
          await this.restoreTerminalTab(tab.id);
          await this.restoreClaudeResume(tab, { isServerStart });
        } else if (cliState === 'ready-for-review') {
          await this.restoreQuestion(this.tabs.get(tab.id)!);
        } else if (cliState === 'unknown') {
          this.resolveUnknown(tab.id).catch((err) => log.warn('resolveUnknown failed: %s', err));
        }
      }
    }
  }

  getLiveAgent(tabId: string): { providerId: string; sessionId: string } | null {
    const live = this.liveTabs.get(tabId);
    return live ? { providerId: claudeProvider.id, sessionId: live.session.sessionId } : null;
  }

  /** Also for Claude versions of which only the start hook is known. */
  hasAgentStarted(tabId: string, since: number): boolean {
    return (this.liveTabs.get(tabId)?.session.startedAt ?? 0) >= since || (this.tabs.get(tabId)?.lastHookAt ?? 0) >= since;
  }

  // --- Claude started by hand in a terminal tab ---

  expectResume(tabId: string, sessionId: string): void {
    this.resumingTabs.set(tabId, Date.now() + RESUMING_MS);
    const entry = this.tabs.get(tabId);
    if (!entry || entry.liveAgent) return;
    entry.agentProviderId = claudeProvider.id;
    entry.agentSessionId = sessionId;
    this.broadcastUpdate(tabId, entry);
  }

  /** The page that changes a tab into a terminal doesn't wait for the next poll to start Claude in it. */
  markAsTerminal(tabId: string): void {
    const entry = this.tabs.get(tabId);
    if (!entry || entry.panelType === 'terminal') return;
    entry.panelType = 'terminal';
    const session = this.getLiveSession(entry.tmuxSession);
    if (session) this.observeLiveSession(tabId, session);
  }

  /** While Claude asks a question, pasted text could answer it. */
  async giveInput(tabId: string, text: string): Promise<boolean> {
    const entry = this.tabs.get(tabId);
    const status = this.liveTabs.get(tabId)?.session.status;
    if (!entry || entry.cliState === 'needs-input' || (status !== 'idle' && status !== 'busy')) return false;
    await giveToTerminal(entry.tmuxSession, () => pasteText(entry.tmuxSession, text));
    return true;
  }

  giveInputWhenReady(tabId: string, text: string): void {
    this.pendingInputs.set(tabId, text);
  }

  private deliverPendingInput(tabId: string): void {
    if (!this.pendingInputs.has(tabId) || this.liveTabs.get(tabId)?.session.status !== 'idle') return;
    setTimeout(() => {
      const text = this.pendingInputs.get(tabId);
      if (!text || this.liveTabs.get(tabId)?.session.status !== 'idle') return;
      this.pendingInputs.delete(tabId);
      this.giveInput(tabId, text).catch((err) => log.warn({ err, tabId }, 'input could not be pasted'));
    }, PROMPT_READY_DELAY_MS);
  }

  /** For Claude versions that don't say in which tmux session they run, so that only the start hook is known. */
  private deliverPendingInputWithoutFile(tabId: string, entry: ITabStatusEntry): void {
    if (!this.pendingInputs.has(tabId)) return;
    setTimeout(() => {
      const text = this.pendingInputs.get(tabId);
      if (!text || this.liveTabs.has(tabId) || entry.cliState !== 'idle') return;
      this.pendingInputs.delete(tabId);
      giveToTerminal(entry.tmuxSession, () => pasteText(entry.tmuxSession, text)).catch((err) => log.warn({ err, tabId }, 'input could not be pasted'));
    }, PROMPT_READY_WITHOUT_FILE_MS);
  }

  private getLiveSession(tmuxSession: string): ILiveClaudeSession | null {
    const session = this.liveSessions.get(tmuxSession);
    return session && !this.endedProcesses.has(processKey(session)) ? session : null;
  }

  private isResuming(tabId: string): boolean {
    return (this.resumingTabs.get(tabId) ?? 0) > Date.now();
  }

  private attachLiveSession(tabId: string, entry: ITabStatusEntry, session: ILiveClaudeSession): ILiveTab {
    const live: ILiveTab = {
      session,
      panePid: null,
      turnStartedAt: session.statusUpdatedAt,
      turnEndedAt: 0,
      promptsSince: session.statusUpdatedAt - PROMPT_LEAD_MS,
      contextReadAt: 0,
      contextReadId: 0,
      contextTimer: null,
      pendingName: null,
      tabRenamedAt: 0,
      renameSentAt: 0,
      typedName: null,
      sessionSince: 0,
      isTypingName: false,
      renameTimer: null,
      queue: Promise.resolve(),
    };
    this.liveTabs.set(tabId, live);
    this.resumingTabs.delete(tabId);
    getSessionPanePid(entry.tmuxSession).then((panePid) => { live.panePid = panePid; }).catch(() => {});
    entry.liveAgent = true;
    entry.hasBackgroundWork = session.hasBackgroundWork;
    entry.agentProviderId = claudeProvider.id;
    entry.agentSessionId = session.sessionId;
    return live;
  }

  /** For sessions whose last change nobody saw, as after a server start: sets the state without notifications. */
  private async restoreTerminalTab(tabId: string): Promise<void> {
    const entry = this.tabs.get(tabId);
    if (!entry) return;
    const savedState = entry.cliState;
    const session = this.getLiveSession(entry.tmuxSession);

    if (session) {
      const live = this.attachLiveSession(tabId, entry, session);
      this.keepForResume(entry, session);
      // A leftover from an earlier turn would pass for the answer to an open question
      if (session.status !== 'idle') entry.lastUserMessage = null;
      live.queue = this.followName(entry, live, session, undefined)
        .then(() => this.restoreLiveState(tabId, entry, session))
        .then(() => this.restoreQuestion(entry))
        .catch((err) => log.warn({ err, tabId }, 'live session restore failed'));
      await live.queue;
      this.showContext(tabId, entry);
      this.deliverPendingInput(tabId);
    } else if (savedState !== 'idle') {
      entry.cliState = 'inactive';
    }
    entry.readyForReviewAt = entry.cliState === 'ready-for-review' ? Date.now() : null;
    if (entry.cliState !== savedState) this.persistToLayout(entry);
  }

  private isSavedConversation(tab: ITab): boolean {
    const session = this.getLiveSession(tab.sessionName);
    return !session || session.sessionId === tab.claudeResume?.sessionId;
  }

  private async restoreQuestion(entry: ITabStatusEntry): Promise<void> {
    if (entry.cliState === 'ready-for-review') {
      entry.hasOpenQuestion = !!entry.hasOpenQuestion || await this.readsAsQuestion(entry);
      entry.asksUser = entry.hasOpenQuestion;
    } else if (!UNFINISHED_STATES.has(entry.cliState)) {
      entry.hasOpenQuestion = false;
    }
  }

  private async readsAsQuestion(entry: ITabStatusEntry): Promise<boolean> {
    const provider = providerOf(entry);
    if (!provider || !entry.jsonlPath) return false;
    return endsWithQuestion((await provider.readSessionHistoryStats(entry.jsonlPath)).lastAssistantText);
  }

  private async restoreLiveState(tabId: string, entry: ITabStatusEntry, session: ILiveClaudeSession): Promise<void> {
    entry.jsonlPath = await findClaudeTranscript(session.cwd, session.sessionId);
    if (!session.status) return;
    if (session.status === 'busy') {
      entry.cliState = 'busy';
      entry.busySince = session.statusUpdatedAt || Date.now();
    } else if (session.status === 'waiting') {
      entry.cliState = 'needs-input';
      entry.lastEvent ??= { name: 'notification', at: Date.now(), seq: 0 };
    } else if (UNFINISHED_STATES.has(entry.cliState)) {
      const snapshot = entry.jsonlPath ? await claudeProvider.readRuntimeSnapshot(entry.jsonlPath) : null;
      const hasReply = snapshot?.idle && !snapshot.stale && !snapshot.interrupted && snapshot.lastAssistantSnippet;
      entry.cliState = hasReply ? 'ready-for-review' : 'idle';
    } else if (entry.cliState !== 'ready-for-review') {
      entry.cliState = 'idle';
    }
    if (entry.jsonlPath && (entry.cliState === 'busy' || entry.cliState === 'needs-input')) {
      this.startJsonlWatch(tabId, entry.jsonlPath);
    }
  }

  private observeLiveSession(tabId: string, session: ILiveClaudeSession | null): void {
    const entry = this.tabs.get(tabId);
    if (!entry || !isTerminalPanel(entry.panelType)) return;

    const known = this.liveTabs.get(tabId);
    if (!session) {
      if (known) this.detachLiveSession(tabId, entry);
      return;
    }

    const previous = known?.session;
    const live = known ?? this.attachLiveSession(tabId, entry, session);
    live.session = session;
    live.queue = live.queue
      .then(() => this.applyLiveSession(tabId, entry, live, session, previous))
      .catch((err) => log.warn({ err, tabId }, 'live session update failed'));
  }

  private keepForResume(entry: ITabStatusEntry, { sessionId, cwd }: ILiveClaudeSession): void {
    const others = [...this.tabs.values()].filter((tab) => isTerminalPanel(tab.panelType) && tab.tmuxSession !== entry.tmuxSession);
    Promise.all([
      updateTabClaudeResume(entry.tmuxSession, { sessionId, cwd }),
      ...others.map((tab) => forgetWaitingClaude(tab.tmuxSession, sessionId)),
    ]).catch((err) => log.warn({ err }, 'saving the conversation to reopen failed'));
  }

  private async restoreClaudeResume(tab: ITab, { isServerStart }: { isServerStart: boolean }): Promise<void> {
    const entry = this.tabs.get(tab.id);
    if (!entry || !tab.claudeResume || entry.liveAgent) return;
    if (this.isResuming(tab.id)) {
      entry.agentProviderId = claudeProvider.id;
      entry.agentSessionId = tab.claudeResume.sessionId;
    } else if (isServerStart && !tab.claudeResume.isWaiting && entry.currentProcess && SAFE_SHELLS.has(entry.currentProcess)) {
      // Claude ended while the server wasn't running, in a terminal that is still there
      await updateTabClaudeResume(entry.tmuxSession, null);
    }
  }

  private forgetClaudeSoon(tabId: string, entry: ITabStatusEntry, panePid: number | null): void {
    setTimeout(() => {
      this.forgetClaudeIfLeft(tabId, entry, panePid).catch((err) => log.warn({ err, tabId }, 'forget conversation failed'));
    }, LEFT_CLAUDE_AFTER_MS).unref();
  }

  private async forgetClaudeIfLeft(tabId: string, entry: ITabStatusEntry, panePid: number | null): Promise<void> {
    if (!panePid || this.liveTabs.has(tabId) || this.tabs.get(tabId) !== entry) return;
    // Another pane means that tmux was restarted, so the user didn't end Claude
    if (await getSessionPanePid(entry.tmuxSession) !== panePid || this.liveTabs.has(tabId)) return;
    const command = await getPaneCurrentCommand(entry.tmuxSession);
    if (!command || !SAFE_SHELLS.has(command)) {
      this.forgetClaudeSoon(tabId, entry, panePid);
      return;
    }
    await updateTabClaudeResume(entry.tmuxSession, null);
  }

  private detachLiveSession(tabId: string, entry: ITabStatusEntry): void {
    const panePid = this.liveTabs.get(tabId)?.panePid ?? null;
    this.liveTabs.delete(tabId);
    this.forgetClaudeSoon(tabId, entry, panePid);
    this.applyCliState(tabId, entry, 'inactive', { silent: true });
    this.stopJsonlWatch(tabId);
    entry.liveAgent = false;
    entry.agentProviderId = undefined;
    this.clearAgentSession(entry);
    this.persistToLayout(entry);
    this.broadcastUpdate(tabId, entry);
  }

  private clearAgentSession(entry: ITabStatusEntry): void {
    entry.agentSessionId = null;
    entry.jsonlPath = null;
    entry.agentSummary = null;
    entry.lastUserMessage = null;
    entry.lastAssistantMessage = null;
    entry.currentAction = null;
    entry.context = null;
    entry.hasBackgroundWork = false;
  }

  /** During a turn every few seconds, and once when it ends. */
  private async refreshContext(tabId: string, entry: ITabStatusEntry, options: { force?: boolean } = {}): Promise<void> {
    const live = this.liveTabs.get(tabId);
    const { jsonlPath, agentSessionId } = entry;
    if (!live || !jsonlPath || !agentSessionId || this.tabs.get(tabId) !== entry) return;
    const wait = live.contextReadAt + CONTEXT_READ_INTERVAL_MS - Date.now();
    if (!options.force && wait > 0) {
      live.contextTimer ??= setTimeout(() => {
        live.contextTimer = null;
        this.showContext(tabId, entry);
      }, wait);
      return;
    }
    live.contextReadAt = Date.now();
    const readId = ++live.contextReadId;

    const stats = await readSessionStats(agentSessionId);
    const context = await readContextUsage(jsonlPath, { size: stats?.contextWindowSize, receivedAt: stats?.receivedAt });
    const isOutdated = this.liveTabs.get(tabId) !== live || entry.jsonlPath !== jsonlPath || live.contextReadId !== readId;
    if (isOutdated || isSameContext(entry.context, context)) return;
    entry.context = context;
    this.broadcastUpdate(tabId, entry);
  }

  private showContext(tabId: string, entry: ITabStatusEntry, options = { force: true }): void {
    this.refreshContext(tabId, entry, options).catch((err) => log.debug({ err, tabId }, 'context read failed'));
  }

  // --- One name for the tab and its Claude ---

  private async followName(
    entry: ITabStatusEntry,
    live: ILiveTab,
    session: ILiveClaudeSession,
    previous: ILiveClaudeSession | undefined,
  ): Promise<void> {
    const isNewSession = previous?.pid !== session.pid || previous.sessionId !== session.sessionId;
    const hasOtherName = !isNewSession && previous.name !== session.name;
    // A resumed conversation gets its name a moment after it appears
    const isRenamed = hasOtherName && Date.now() - live.sessionSince > NAME_SETTLES_MS;
    if (isNewSession) {
      live.pendingName = null;
      live.renameSentAt = 0;
      live.sessionSince = Date.now();
    }
    if (hasOtherName) {
      const isOurs = Date.now() - live.renameSentAt < RENAME_ANSWER_MS;
      live.renameSentAt = 0;
      if (isOurs || !session.name || session.nameSince < live.tabRenamedAt) return;
      if (isRenamed) live.pendingName = null;
    }
    if (!isNewSession && !hasOtherName) return;
    if ((await getConfig()).syncTabNames === false) return;
    await followClaudeName(entry.tmuxSession, { sessionId: session.sessionId, name: session.name, isNew: isRenamed });
    if (isRenamed && session.name) await passNameToWorkspaceOf(entry.tmuxSession, session.name);
  }

  /** The user renamed the tab. */
  async renameLiveClaude(tabId: string, name: string): Promise<void> {
    const live = this.liveTabs.get(tabId);
    if (!live || (await getConfig()).syncTabNames === false) return;
    live.tabRenamedAt = Date.now();
    const isAnswerDue = live.isTypingName || Date.now() - live.renameSentAt < RENAME_ANSWER_MS;
    const claudeName = isAnswerDue ? live.typedName : live.session.name;
    live.pendingName = !name || claudeName === name ? null : name;
    this.tryRename(tabId, live);
  }

  private tryRename(tabId: string, live: ILiveTab): void {
    this.typePendingName(tabId, live).catch((err) => log.warn({ err, tabId }, 'renaming Claude failed'));
  }

  private async typePendingName(tabId: string, live: ILiveTab): Promise<void> {
    const entry = this.tabs.get(tabId);
    const name = live.pendingName;
    if (!entry || !name || live.isTypingName || this.liveTabs.get(tabId) !== live || live.session.status !== 'idle') return;

    const quietIn = getLastKeyAt(entry.tmuxSession) + QUIET_BEFORE_TYPING_MS - Date.now();
    if (quietIn > 0) {
      if (live.renameTimer) clearTimeout(live.renameTimer);
      live.renameTimer = setTimeout(() => {
        live.renameTimer = null;
        this.tryRename(tabId, live);
      }, quietIn);
      return;
    }

    live.isTypingName = true;
    live.typedName = name;
    let isAgain = false;
    try {
      const result = await typeRename(entry.tmuxSession, name);
      if (result === 'sent') live.renameSentAt = Date.now();
      const isQuiet = Date.now() - getLastKeyAt(entry.tmuxSession) > QUIET_BEFORE_TYPING_MS;
      if (result === 'not-now' && isQuiet) onNextKey(entry.tmuxSession, () => this.tryRename(tabId, live));
      else if (result === 'not-now') isAgain = true;
      else if (live.pendingName === name) live.pendingName = null;
    } finally {
      live.isTypingName = false;
    }
    if (live.pendingName && (isAgain || live.pendingName !== name)) this.tryRename(tabId, live);
  }

  getTmuxSession(tabId: string): string | null {
    return this.tabs.get(tabId)?.tmuxSession ?? null;
  }

  getTranscript(tabId: string): string | null {
    return (this.liveTabs.has(tabId) && this.tabs.get(tabId)?.jsonlPath) || null;
  }

  private async applyLiveSession(
    tabId: string,
    entry: ITabStatusEntry,
    live: ILiveTab,
    session: ILiveClaudeSession,
    previous: ILiveClaudeSession | undefined,
  ): Promise<void> {
    const isAttached = (): boolean => this.liveTabs.get(tabId) === live && this.tabs.get(tabId) === entry;
    if (!isAttached()) return;

    const isNewProcess = previous?.pid !== session.pid;
    const isNewSession = isNewProcess || previous.sessionId !== session.sessionId;
    if (isNewSession) {
      this.stopJsonlWatch(tabId);
      this.clearAgentSession(entry);
      entry.agentSessionId = session.sessionId;
      this.keepForResume(entry, session);
    }
    if (!entry.jsonlPath) {
      const jsonlPath = await findClaudeTranscript(session.cwd, session.sessionId);
      if (!isAttached()) return;
      entry.jsonlPath = jsonlPath;
    }

    await this.followName(entry, live, session, previous);
    if (!isAttached()) return;
    if (isNewSession) {
      this.updateTabFromHook(entry.tmuxSession, 'session-start');
      this.broadcastUpdate(tabId, entry);
    }

    if (isNewSession) entry.hasOpenQuestion = false;
    if (!!entry.hasBackgroundWork !== session.hasBackgroundWork) {
      entry.hasBackgroundWork = session.hasBackgroundWork;
      this.broadcastUpdate(tabId, entry);
    }

    const wasInTurn = !isNewSession && (previous?.status === 'busy' || previous?.status === 'waiting');
    if ((session.status === 'busy' || session.status === 'waiting') && !wasInTurn) {
      live.turnStartedAt = session.statusUpdatedAt || Date.now();
      live.promptsSince = Math.max(live.turnStartedAt - PROMPT_LEAD_MS, live.turnEndedAt);
      entry.lastUserMessage = null;
      this.showLivePrompt(tabId, entry, live).catch((err) => log.debug({ err, tabId }, 'prompt read failed'));
    }

    if (session.status === 'idle' && wasInTurn) live.turnEndedAt = session.statusUpdatedAt || Date.now();

    if (session.status === 'busy' && entry.cliState !== 'busy') {
      this.updateTabFromHook(entry.tmuxSession, 'prompt-submit');
    } else if (session.status === 'waiting' && entry.cliState !== 'needs-input') {
      this.updateTabFromHook(entry.tmuxSession, 'notification');
    } else if (session.status === 'idle' && UNFINISHED_STATES.has(entry.cliState)) {
      await this.finishLiveTurn(tabId, entry, live, session);
    }
    if (session.status === 'idle' || session.status === 'waiting') this.showContext(tabId, entry);
    this.deliverPendingInput(tabId);
    if (session.status === 'idle') this.tryRename(tabId, live);
  }

  /** The prompt reaches the transcript around the time Claude becomes busy, sometimes slightly later. */
  private async showLivePrompt(tabId: string, entry: ITabStatusEntry, live: ILiveTab): Promise<void> {
    const { turnStartedAt } = live;
    const isSameTurn = (): boolean => this.liveTabs.get(tabId) === live && live.turnStartedAt === turnStartedAt;

    for (let attempt = 1; attempt <= PROMPT_READ_ATTEMPTS; attempt++) {
      await sleep(TRANSCRIPT_READ_DELAY_MS);
      // Claude creates the transcript with the first prompt
      const { cwd, sessionId } = live.session;
      const jsonlPath = entry.jsonlPath ?? await findClaudeTranscript(cwd, sessionId);
      const prompt = jsonlPath ? await readLastPrompt(jsonlPath, live.promptsSince) : null;
      if (!isSameTurn() || live.session.sessionId !== sessionId) return;

      if (jsonlPath && !entry.jsonlPath) {
        entry.jsonlPath = jsonlPath;
        if (entry.cliState === 'busy') this.startJsonlWatch(tabId, jsonlPath);
      }
      if (prompt) {
        if (entry.lastUserMessage === prompt) return;
        entry.lastUserMessage = prompt;
        this.answerQuestion(entry);
        this.broadcastUpdate(tabId, entry);
        return;
      }
    }
  }

  /**
   * Claude also becomes idle after Esc and after commands that have no reply. Only a reply written during this
   * turn counts as finished work; it can reach the transcript slightly later than the session file.
   */
  private async finishLiveTurn(
    tabId: string,
    entry: ITabStatusEntry,
    live: ILiveTab,
    session: ILiveClaudeSession,
  ): Promise<void> {
    const hasMovedOn = (): boolean =>
      this.liveTabs.get(tabId) !== live
      || live.session !== session
      || !UNFINISHED_STATES.has(entry.cliState);

    for (let attempt = 1; attempt <= TURN_END_READ_ATTEMPTS && entry.jsonlPath; attempt++) {
      const [stats, snapshot] = await Promise.all([
        claudeProvider.readSessionHistoryStats(entry.jsonlPath),
        claudeProvider.readRuntimeSnapshot(entry.jsonlPath, { force: true }),
      ]);
      if (hasMovedOn()) return;
      if (snapshot.interrupted) {
        // Only the user can do that, so they have seen the question
        entry.hasOpenQuestion = false;
        break;
      }

      const hasReply = (stats.lastAssistantTs ?? 0) >= live.turnStartedAt;
      const isComplete = snapshot.idle && !snapshot.stale;
      if (hasReply && (isComplete || attempt === TURN_END_READ_ATTEMPTS)) {
        entry.lastUserMessage ??= await readLastPrompt(entry.jsonlPath, live.promptsSince);
        if (hasMovedOn()) return;
        entry.hasOpenQuestion = endsWithQuestion(stats.lastAssistantText) || (!!entry.hasOpenQuestion && !entry.lastUserMessage);
        entry.asksUser = entry.hasOpenQuestion;
        this.updateTabFromHook(entry.tmuxSession, 'stop');
        return;
      }
      await sleep(TRANSCRIPT_READ_DELAY_MS);
      if (hasMovedOn()) return;
    }

    if (entry.hasOpenQuestion && !entry.lastUserMessage && entry.jsonlPath) {
      entry.lastUserMessage = await readLastPrompt(entry.jsonlPath, live.promptsSince);
      if (hasMovedOn()) return;
    }
    // A turn of Claude's own without a reply leaves the question where it was
    const isStillAsking = !!entry.hasOpenQuestion && !entry.lastUserMessage;
    entry.hasOpenQuestion = isStillAsking;
    this.applyCliState(tabId, entry, isStillAsking ? 'ready-for-review' : 'idle', { silent: true });
    entry.asksUser = isStillAsking;
    this.persistToLayout(entry);
    this.broadcastUpdate(tabId, entry);
  }

  private answerQuestion(entry: ITabStatusEntry): void {
    if (!entry.hasOpenQuestion) return;
    entry.hasOpenQuestion = false;
    this.persistToLayout(entry);
  }

  private async resolveUnknown(tabId: string): Promise<void> {
    const entry = this.tabs.get(tabId);
    if (!entry || entry.cliState !== 'unknown') return;

    const provider = getProviderByPanelType(entry.panelType);
    const paneInfo = (await getAllPanesInfo()).get(entry.tmuxSession);
    const childPids = paneInfo?.pid ? await getChildPids(paneInfo.pid) : [];
    const agentRunning = paneInfo?.pid && provider
      ? await provider.isAgentRunning(paneInfo.pid, childPids)
      : false;

    if (!agentRunning) {
      this.applyCliState(tabId, entry, 'idle', { silent: true });
      this.persistToLayout(entry);
      this.broadcastUpdate(tabId, entry);
      return;
    }

    if (provider && entry.jsonlPath) {
      const { idle, stale, lastAssistantSnippet } = await provider.readRuntimeSnapshot(entry.jsonlPath);
      if (idle && !stale && lastAssistantSnippet) {
        this.applyCliState(tabId, entry, 'ready-for-review', { silent: true });
        await this.restoreQuestion(entry);
        this.persistToLayout(entry);
        this.broadcastUpdate(tabId, entry);
        return;
      }
    }
  }

  private async readTabMetadata(
    paneInfo: IPaneInfo | undefined,
    provider: IAgentProvider | null,
    tab?: ITab,
  ): Promise<{ lastAssistantSnippet: string | null; currentAction: ICurrentAction | null; jsonlPath: string | null }> {
    const empty = { lastAssistantSnippet: null, currentAction: null, jsonlPath: null };
    if (!paneInfo || !paneInfo.pid || !provider) return empty;

    const childPids = await getChildPids(paneInfo.pid);
    const running = await provider.isAgentRunning(paneInfo.pid, childPids);
    if (!running) return empty;

    if (tab) {
      const persistedJsonlPath = provider.readJsonlPath(tab);
      if (persistedJsonlPath) {
        try {
          await fs.access(persistedJsonlPath);
          const { lastAssistantSnippet, currentAction } = await provider.readRuntimeSnapshot(persistedJsonlPath);
          return { lastAssistantSnippet, currentAction, jsonlPath: persistedJsonlPath };
        } catch { /* fall through */ }
      }

      const persistedSessionId = provider.readSessionId(tab);
      if (persistedSessionId && provider.id === CODEX_PROVIDER_ID) {
        const codexSession = await findCodexSessionById(persistedSessionId);
        if (codexSession?.jsonlPath) {
          const { lastAssistantSnippet, currentAction } = await provider.readRuntimeSnapshot(codexSession.jsonlPath);
          return { lastAssistantSnippet, currentAction, jsonlPath: codexSession.jsonlPath };
        }
      }
    }

    const session = await provider.detectActiveSession(paneInfo.pid, childPids);
    if (session.status !== 'running' || !session.jsonlPath) {
      return { lastAssistantSnippet: null, currentAction: null, jsonlPath: session.jsonlPath ?? null };
    }

    const { lastAssistantSnippet, currentAction } = await provider.readRuntimeSnapshot(session.jsonlPath);
    return { lastAssistantSnippet, currentAction, jsonlPath: session.jsonlPath };
  }

  private async detectTerminalStatus(
    paneInfo?: IPaneInfo,
  ): Promise<{ terminalStatus: TTerminalStatus; listeningPorts: number[] }> {
    if (!paneInfo || !paneInfo.pid) return { terminalStatus: 'idle', listeningPorts: [] };

    const ports = await getListeningPorts(paneInfo.pid);
    if (ports.length > 0) return { terminalStatus: 'server', listeningPorts: ports };

    const isShell = SAFE_SHELLS.has(paneInfo.command);
    return { terminalStatus: isShell ? 'idle' : 'running', listeningPorts: [] };
  }

  private getPollingInterval(): number {
    const count = this.tabs.size;
    if (count >= TAB_COUNT_LARGE) return POLL_INTERVAL_LARGE;
    if (count >= TAB_COUNT_MEDIUM) return POLL_INTERVAL_MEDIUM;
    return POLL_INTERVAL_SMALL;
  }

  /** After a tmux reset: every terminal is new. */
  async rescan(): Promise<void> {
    for (const { session } of this.liveTabs.values()) this.endedProcesses.add(processKey(session));
    await this.scanAll();
  }

  startPolling(): void {
    this.stopPolling();
    this.currentInterval = this.getPollingInterval();
    this.pollingTimer = setInterval(() => {
      this.poll().catch((err) => {
        log.error({ err }, 'Polling error');
      });
    }, this.currentInterval);
  }

  stopPolling(): void {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
      this.currentInterval = 0;
    }
  }

  async poll(): Promise<void> {
    const { workspaces } = await getWorkspaces();
    await this.liveSessions.refresh();
    const panesInfo = await getAllPanesInfo();
    const knownTabIds = new Set<string>();
    const tabsBeforePoll = new Set(this.tabs.keys());
    const shellFolders = await getProcessCwds([...panesInfo.values()].map(({ pid }) => pid));
    const now = Date.now();

    for (const ws of workspaces) {
      const layout = await readLayoutFile(resolveLayoutFile(ws.id));
      if (!layout) continue;

      const tabs = collectAllTabs(layout.root);
      const folders = new Map(tabs.flatMap((tab): [string, string][] => {
        const folder = shellFolders.get(panesInfo.get(tab.sessionName)?.pid ?? 0);
        return folder && folder !== tab.cwd ? [[tab.id, folder]] : [];
      }));
      if (folders.size > 0) {
        await saveTabFolders(ws.id, folders).catch((err) => log.warn({ err }, 'saving tab folders failed'));
      }

      for (const tab of tabs) {
        knownTabIds.add(tab.id);
        const existing = this.tabs.get(tab.id);
        const paneInfo = panesInfo.get(tab.sessionName);
        const provider = getProviderByPanelType(tab.panelType);

        const { terminalStatus, listeningPorts } = provider
          ? { terminalStatus: 'idle' as const, listeningPorts: [] as number[] }
          : await this.detectTerminalStatus(paneInfo);
        const currentProcess = paneInfo?.command;
        const newPaneTitle = paneInfo ? `${paneInfo.command}|${paneInfo.path}` : undefined;

        if (!existing) {
          const persisted: TCliState = (tab.cliState as TCliState | undefined) ?? 'idle';
          const initialState: TCliState = persisted === 'busy' ? 'unknown' : persisted;
          const detected = await this.readTabMetadata(paneInfo, provider, tab);
          // Registered by the request that created it, while this poll was reading
          if (this.tabs.has(tab.id)) continue;
          // lastEvent는 메모리 전용이라 재시작 시 유실. persisted needs-input을 복원할 때는
          // 클라이언트 ack가 seq=0과 매칭할 baseline이 필요하므로 합성한다.
          const syntheticLastEvent: ILastEvent | null = initialState === 'needs-input'
            ? { name: 'notification', at: Date.now(), seq: 0 }
            : null;
          const entry: ITabStatusEntry = {
            cliState: initialState,
            workspaceId: ws.id,
            tabName: tab.name || (newPaneTitle ? formatTabTitle(newPaneTitle, tab.panelType) : ''),
            currentProcess,
            paneTitle: newPaneTitle,
            tmuxSession: tab.sessionName,
            panelType: tab.panelType,
            terminalStatus,
            listeningPorts,
            ...entryAgentFields(provider, tab, detected.jsonlPath),
            lastUserMessage: tab.lastUserMessage,
            lastAssistantMessage: detected.lastAssistantSnippet,
            currentAction: detected.currentAction,
            jsonlPath: detected.jsonlPath,
            lastEvent: syntheticLastEvent,
            eventSeq: 0,
          };
          this.tabs.set(tab.id, entry);
          if (isTerminalPanel(tab.panelType)) await this.restoreTerminalTab(tab.id);
          this.persistToLayout(entry);
          this.broadcastUpdate(tab.id, entry);
          if (entry.cliState === 'unknown') {
            this.resolveUnknown(tab.id).catch((err) => log.warn('resolveUnknown failed: %s', err));
          }
          continue;
        }

        const processChanged = existing.currentProcess !== currentProcess;
        const panelTypeChanged = existing.panelType !== tab.panelType;
        if (isTerminalPanel(tab.panelType)) {
          existing.panelType = tab.panelType;
          const session = this.getLiveSession(tab.sessionName);
          if (session && !this.liveTabs.has(tab.id)) {
            await this.restoreTerminalTab(tab.id);
            this.broadcastUpdate(tab.id, existing);
          }
        } else if (existing.liveAgent) {
          this.liveTabs.delete(tab.id);
          existing.liveAgent = false;
          existing.context = null;
        }
        const isLive = existing.liveAgent === true;
        const keepsAgentFields = isLive || this.isResuming(tab.id);
        const messageChanged = !isLive && existing.lastUserMessage !== tab.lastUserMessage;
        const refreshed = await this.readTabMetadata(paneInfo, provider, tab);
        existing.tabName = tab.name || (newPaneTitle ? formatTabTitle(newPaneTitle, tab.panelType) : '');
        existing.currentProcess = currentProcess;
        existing.paneTitle = newPaneTitle;
        existing.workspaceId = ws.id;
        existing.panelType = tab.panelType;
        if (!keepsAgentFields) {
          existing.agentProviderId = provider?.id;
          existing.agentSessionId = provider?.sessionIdFromJsonlPath(refreshed.jsonlPath)
            ?? provider?.readSessionId(tab) ?? null;
          existing.jsonlPath = refreshed.jsonlPath ?? existing.jsonlPath;
          existing.lastUserMessage = tab.lastUserMessage;
        }

        if (processChanged) {
          existing.processRetries = PROCESS_RETRY_COUNT;
        }
        const processRetryNeeded = !processChanged && (existing.processRetries ?? 0) > 0;
        if (processRetryNeeded) {
          existing.processRetries = existing.processRetries! - 1;
        }

        const prevPorts = existing.listeningPorts;
        const portsChanged = prevPorts?.length !== listeningPorts.length
          || listeningPorts.some((p, i) => prevPorts![i] !== p);
        const terminalChanged = existing.terminalStatus !== terminalStatus || portsChanged;
        if (terminalChanged) {
          existing.terminalStatus = terminalStatus;
          existing.listeningPorts = listeningPorts;
        }

        let summaryChanged = false;
        const tabSummary = provider ? provider.readSummary(tab) : null;
        if (isLive) {
          const summary = claudeProvider.parsePaneTitle(await getPaneTitle(tab.sessionName));
          if (summary && summary !== existing.agentSummary) {
            existing.agentSummary = summary;
            summaryChanged = true;
          }
        } else if (existing.cliState === 'busy' || existing.cliState === 'needs-input') {
          const paneTitle = await getPaneTitle(tab.sessionName);
          const liveSummary = provider?.parsePaneTitle(paneTitle) ?? null;
          const nextSummary = liveSummary ?? tabSummary;
          if (nextSummary !== existing.agentSummary) {
            existing.agentSummary = nextSummary;
            summaryChanged = true;
            if (liveSummary && provider) {
              updateTabAgentSummary(tab.sessionName, provider, liveSummary).catch(() => {});
            }
          }
        } else {
          if (existing.agentSummary !== tabSummary) {
            existing.agentSummary = tabSummary;
            summaryChanged = true;
          }
        }

        let agentRunningCache: boolean | null = null;
        const checkAgentRunning = async (): Promise<boolean> => {
          if (agentRunningCache !== null) return agentRunningCache;
          if (!paneInfo?.pid || !provider) {
            agentRunningCache = false;
            return false;
          }
          const childPids = await getChildPids(paneInfo.pid);
          agentRunningCache = await provider.isAgentRunning(paneInfo.pid, childPids);
          return agentRunningCache;
        };

        if (!isLive && existing.cliState === 'busy' && existing.lastEvent
            && now - existing.lastEvent.at > BUSY_STUCK_MS) {
          if (!(await checkAgentRunning())) {
            log.info({ tabId: tab.id }, 'busy stuck — agent process gone, forcing idle');
            this.applyCliState(tab.id, existing, 'idle', { silent: true });
            this.persistToLayout(existing);
            this.broadcastUpdate(tab.id, existing);
            continue;
          }
        }

        if (provider && AGENT_GUARDED_STATES.has(existing.cliState)) {
          const stamp = existing.lastResumeOrStartedAt;
          const inGrace = stamp !== undefined && now - stamp < AGENT_LAUNCH_GRACE_MS;
          if (!inGrace) {
            const title = existing.paneTitle ?? '';
            const titleShellStyle = !!title && SHELL_TITLE_RE.test(title);
            if ((!title || titleShellStyle) && !(await checkAgentRunning())) {
              log.info({ tabId: tab.id, prevState: existing.cliState }, 'agent process gone — transitioning to inactive');
              this.applyCliState(tab.id, existing, 'inactive', { silent: true });
              this.persistToLayout(existing);
              this.broadcastUpdate(tab.id, existing);
              continue;
            }
          }
        }

        if (existing.cliState === 'inactive' && existing.panelType === 'codex-cli' && provider) {
          if (await this.checkCodexTuiReady(existing, checkAgentRunning)) {
            hookLog.debug({ tabId: tab.id }, 'codex tui ready — synthetic session-start');
            this.updateTabFromHook(existing.tmuxSession, 'session-start');
            continue;
          }
        }

        if (terminalChanged || processChanged || processRetryNeeded || messageChanged || panelTypeChanged || summaryChanged) {
          this.broadcastUpdate(tab.id, existing);
        }
      }
    }

    for (const tabId of tabsBeforePoll) {
      if (!knownTabIds.has(tabId) && this.tabs.has(tabId)) {
        this.stopJsonlWatch(tabId);
        this.tabs.delete(tabId);
        this.liveTabs.delete(tabId);
        this.broadcastRemove(tabId);
      }
    }

    const newInterval = this.getPollingInterval();
    if (this.pollingTimer && newInterval !== this.currentInterval) {
      this.startPolling();
    }
  }

  getAllForClient(): Record<string, IClientTabStatusEntry> {
    const result: Record<string, IClientTabStatusEntry> = {};
    for (const [tabId, entry] of this.tabs) {
      result[tabId] = {
        cliState: entry.cliState,
        workspaceId: entry.workspaceId,
        tabName: entry.tabName,
        currentProcess: entry.currentProcess,
        paneTitle: entry.paneTitle,
        panelType: entry.panelType,
        terminalStatus: entry.terminalStatus,
        listeningPorts: entry.listeningPorts,
        agentProviderId: entry.agentProviderId,
        agentSummary: entry.agentSummary,
        lastUserMessage: entry.lastUserMessage,
        lastAssistantMessage: entry.lastAssistantMessage,
        currentAction: entry.currentAction,
        readyForReviewAt: entry.readyForReviewAt,
        busySince: entry.busySince,
        dismissedAt: entry.dismissedAt,
        agentSessionId: entry.agentSessionId,
        liveAgent: entry.liveAgent,
        asksUser: entry.asksUser,
        hasBackgroundWork: entry.hasBackgroundWork,
        context: entry.context,
        compactingSince: entry.compactingSince,
        permissionRequest: entry.permissionRequest,
        lastEvent: entry.lastEvent,
        eventSeq: entry.eventSeq,
      };
    }
    return result;
  }

  private applyCliState(tabId: string, entry: ITabStatusEntry, newState: TCliState, opts: { silent?: boolean } = {}): void {
    const prevState = entry.cliState;
    if (prevState === newState) return;
    const prevBusySince = entry.busySince;
    entry.cliState = newState;
    entry.readyForReviewAt = newState === 'ready-for-review' ? Date.now() : null;
    entry.busySince = newState === 'busy' ? Date.now() : null;
    if (newState === 'busy') entry.dismissedAt = null;
    if (newState === 'busy' && !entry.liveAgent) entry.hasOpenQuestion = false;
    if (newState !== 'ready-for-review') entry.asksUser = false;
    if (prevState === 'needs-input' && newState !== 'needs-input' && entry.permissionRequest) {
      entry.permissionRequest = null;
    }

    if (newState === 'ready-for-review' && entry.jsonlPath) {
      const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
      delay(500).then(() => this.saveSessionHistory(tabId, entry, prevBusySince, false)).catch((err) => {
        log.warn('Failed to save session history: %s', err);
      });
    }

    if (newState === 'ready-for-review' && !opts.silent) {
      this.sendWebPush(tabId, entry, entry.asksUser ? 'needs-input' : 'review').catch((err) => {
        log.warn('Web push failed: %s', err);
      });
    }

    if (newState === 'needs-input' && !opts.silent) {
      this.sendWebPush(tabId, entry, 'needs-input').catch((err) => {
        log.warn('Web push failed: %s', err);
      });
    }

    const shouldWatch = (newState === 'busy' || newState === 'needs-input') && entry.jsonlPath;
    const keepForFinalRead = newState === 'ready-for-review' && this.jsonlWatchers.has(tabId);
    if (shouldWatch && !this.jsonlWatchers.has(tabId)) {
      this.startJsonlWatch(tabId, entry.jsonlPath!);
    } else if (!shouldWatch && !keepForFinalRead && this.jsonlWatchers.has(tabId)) {
      this.stopJsonlWatch(tabId);
    }
  }

  private async saveSessionHistory(tabId: string, entry: ITabStatusEntry, prevBusySince: number | null | undefined, cancelled: boolean): Promise<void> {
    if (!entry.lastUserMessage) return;

    const provider = entry.agentProviderId ? getProvider(entry.agentProviderId) : getProviderByPanelType(entry.panelType);
    const stats = entry.jsonlPath && provider
      ? await provider.readSessionHistoryStats(entry.jsonlPath)
      : null;
    const { workspaces } = await getWorkspaces();
    const ws = workspaces.find((w) => w.id === entry.workspaceId);
    const now = Date.now();
    const startedAt = stats?.firstUserTs ?? prevBusySince ?? now;
    const completedAt = cancelled ? now : (stats?.lastAssistantTs ?? now);
    const duration = cancelled
      ? completedAt - startedAt
      : (stats?.turnDurationMs ?? (completedAt - startedAt));

    const providerId = entry.agentProviderId === 'codex' ? 'codex' : 'claude';
    const historyEntry: ISessionHistoryEntry = {
      id: nanoid(),
      workspaceId: entry.workspaceId,
      workspaceName: ws?.name ?? entry.workspaceId,
      workspaceDir: ws?.directories[0] ?? null,
      tabId,
      providerId,
      agentSessionId: entry.agentSessionId ?? null,
      prompt: stats?.lastUserText ?? entry.lastUserMessage,
      result: stats?.lastAssistantText ?? null,
      startedAt,
      completedAt,
      duration,
      dismissedAt: completedAt,
      toolUsage: stats?.toolUsage ?? {},
      touchedFiles: stats?.touchedFiles ?? [],
      ...(cancelled ? { cancelled: true } : {}),
    };

    await addSessionHistoryEntry(historyEntry);
    this.broadcast({ type: 'session-history:update', entry: historyEntry });
  }

  dismissTab(tabId: string, { exclude, isExplicit = false }: { exclude?: WebSocket; isExplicit?: boolean } = {}): void {
    const entry = this.tabs.get(tabId);
    if (!entry || entry.cliState !== 'ready-for-review') return;
    if (entry.asksUser && !isExplicit) {
      // The page may have cleared it before it knew about the question
      this.broadcastUpdate(tabId, entry);
      return;
    }
    entry.hasOpenQuestion = false;

    const dismissedAt = Date.now();
    this.applyCliState(tabId, entry, 'idle', { silent: true });
    entry.dismissedAt = dismissedAt;
    this.persistToLayout(entry);
    this.broadcastUpdate(tabId, entry, exclude);

    updateSessionHistoryDismissedAt(tabId, dismissedAt).then((updated) => {
      if (updated) this.broadcast({ type: 'session-history:update', entry: updated });
    }).catch((err) => {
      log.warn('Failed to update session history dismissedAt: %s', err);
    });
  }

  ackNotificationInput(tabId: string, seq: number): void {
    const entry = this.tabs.get(tabId);
    if (!entry) return;
    if (entry.cliState !== 'needs-input') return;
    if (entry.lastEvent?.name !== 'notification' || entry.lastEvent.seq !== seq) return;

    hookLog.debug({ tabId, seq }, 'ack: needs-input→busy');
    this.applyCliState(tabId, entry, 'busy');
    this.persistToLayout(entry);
    this.broadcastUpdate(tabId, entry);
  }

  // Codex의 SessionStart hook은 첫 사용자 메시지 후에야 발사된다(turn.rs:299).
  // 그 전엔 cliState가 'inactive'에 머물러 WebInputBar가 비활성화되므로
  // dead state. 3-layer 신호로 composer가 입력 받을 준비됐다고 확신될 때
  // 합성 session-start를 트리거해 idle로 진입시킨다.
  private async checkCodexTuiReady(
    entry: ITabStatusEntry,
    checkAgentRunning: () => Promise<boolean>,
  ): Promise<boolean> {
    if (!(await checkAgentRunning())) return false;

    const content = await capturePaneAtWidth(entry.tmuxSession, 80, 24).catch((err) => {
      log.warn('codex tui ready capture failed: %s', err);
      return null;
    });
    if (!content) return false;
    return isCodexTuiReadyContent(content);
  }

  async recoverUnknownIfPending(tabId: string): Promise<{ recovered: boolean; reason?: string }> {
    const entry = this.tabs.get(tabId);
    if (!entry) return { recovered: false, reason: 'no-entry' };
    if (entry.cliState !== 'unknown') return { recovered: false, reason: 'not-unknown' };

    const content = await capturePaneAtWidth(entry.tmuxSession, 120, 50).catch((err) => {
      log.warn('recoverUnknownIfPending capture failed: %s', err);
      return null;
    });
    if (!content) return { recovered: false, reason: 'capture-failed' };

    const { options } = parsePermissionOptions(content);
    if (options.length === 0) return { recovered: false, reason: 'no-options' };

    const now = Date.now();
    const seq = (entry.eventSeq ?? 0) + 1;
    entry.eventSeq = seq;
    entry.lastEvent = { name: 'notification', at: now, seq };

    hookLog.debug({ tabId, seq, options: options.length }, 'recover unknown→needs-input from pane capture');
    this.applyCliState(tabId, entry, 'needs-input', { silent: true });
    this.persistToLayout(entry);
    this.broadcastUpdate(tabId, entry);
    return { recovered: true };
  }

  private findTabIdBySession(tmuxSession: string): string | undefined {
    for (const [tabId, entry] of this.tabs) {
      if (entry.tmuxSession === tmuxSession) return tabId;
    }
    return undefined;
  }

  updateTabFromHook(tmuxSession: string, event: string, notificationType?: string): void {
    const tabId = this.findTabIdBySession(tmuxSession);
    if (!tabId) {
      hookLog.debug({ tmuxSession, event, notificationType }, 'no tabId for session');
      return;
    }
    const entry = this.tabs.get(tabId);
    if (!entry) {
      hookLog.debug({ tabId, event, notificationType }, 'no entry for tab');
      return;
    }

    if (event === 'pre-compact' || event === 'post-compact') {
      hookLog.debug({ tabId, event }, 'compact hook');
      this.setCompacting(tabId, entry, event === 'pre-compact' ? Date.now() : null);
      return;
    }

    if (event !== 'session-start' && event !== 'prompt-submit' && event !== 'notification' && event !== 'stop' && event !== 'interrupt') {
      hookLog.debug({ tabId, event, notificationType }, 'unknown event, ignoring');
      return;
    }
    const eventName = event as TEventName;

    if (eventName === 'notification' && notificationType && !INPUT_REQUESTING_NOTIFICATION_TYPES.has(notificationType)) {
      hookLog.debug({ tabId, event: eventName, notificationType }, 'non-input notification, skipping state transition');
      return;
    }

    const now = Date.now();
    const seq = (entry.eventSeq ?? 0) + 1;
    entry.eventSeq = seq;
    entry.lastEvent = { name: eventName, at: now, seq, ...(eventName === 'stop' && entry.asksUser ? { asksUser: true } : {}) };
    if (eventName === 'session-start') entry.lastResumeOrStartedAt = now;
    // Only the user can do that, so they have seen the question
    if (eventName === 'interrupt') entry.hasOpenQuestion = false;
    this.broadcast({ type: 'status:hook-event', tabId, event: entry.lastEvent });

    const prevState = entry.cliState;
    const newState = deriveAgentCliState(entry.lastEvent, prevState);

    hookLog.debug(
      { tabId, event: eventName, notificationType, seq, prevState, newState, transition: prevState !== newState },
      `processed ${eventName}${notificationType ? `(${notificationType})` : ''} ${prevState}→${newState}`,
    );

    if (prevState !== newState) {
      // Without a session file nobody has read the reply yet, and it decides what the notification says
      const isReplyUnread = eventName === 'stop' && !entry.liveAgent;
      this.applyCliState(tabId, entry, newState, { silent: isReplyUnread });
      this.persistToLayout(entry);
      this.broadcastUpdate(tabId, entry);
      if (isReplyUnread) {
        setTimeout(() => {
          this.lookForQuestion(tabId, entry, seq).catch((err) => log.warn({ err, tabId }, 'reply read failed'));
        }, REPLY_WRITTEN_MS);
      }
    }

    if ((newState === 'busy' || newState === 'needs-input') && !entry.jsonlPath && !entry.liveAgent) {
      this.resolveAndWatchJsonl(tabId, tmuxSession).catch(() => {});
    }

    if (eventName === 'stop' && entry.jsonlPath) {
      const refreshSnippet = (force = false) => {
        const provider = providerOf(entry);
        if (!provider || !entry.jsonlPath) return;
        provider.readRuntimeSnapshot(entry.jsonlPath, { force }).then(({ currentAction, lastAssistantSnippet, reset }) => {
          let updated = false;
          if (reset) {
            if (entry.currentAction !== null) { entry.currentAction = null; updated = true; }
            if (entry.lastAssistantMessage !== null) { entry.lastAssistantMessage = null; updated = true; }
          } else {
            if (currentAction !== null && currentAction.summary !== entry.currentAction?.summary) {
              entry.currentAction = currentAction;
              updated = true;
            }
            if (lastAssistantSnippet !== null && entry.lastAssistantMessage !== lastAssistantSnippet) {
              entry.lastAssistantMessage = lastAssistantSnippet;
              updated = true;
            }
          }
          if (updated) this.broadcastUpdate(tabId, entry);
        }).catch(() => {});
      };
      refreshSnippet();
      setTimeout(() => {
        refreshSnippet(true);
      }, 500);
    }
  }

  private async lookForQuestion(tabId: string, entry: ITabStatusEntry, seq: number): Promise<void> {
    const asksUser = await this.readsAsQuestion(entry);
    if (this.tabs.get(tabId) !== entry || entry.eventSeq !== seq) return;
    const isSeen = entry.cliState === 'idle';
    if (!isSeen && entry.cliState !== 'ready-for-review') return;
    if (asksUser) {
      // A click before the question was known doesn't answer it
      if (isSeen) this.applyCliState(tabId, entry, 'ready-for-review', { silent: true });
      entry.dismissedAt = null;
      entry.hasOpenQuestion = true;
      entry.asksUser = true;
      this.persistToLayout(entry);
      this.broadcastUpdate(tabId, entry);
    }
    if (!isSeen) await this.sendWebPush(tabId, entry, asksUser ? 'needs-input' : 'review');
  }

  handleProviderEvent(providerId: string, tmuxSession: string, event: TAgentWorkStateEvent): boolean {
    const tabId = this.findTabIdBySession(tmuxSession);
    if (!tabId) {
      hookLog.debug({ providerId, tmuxSession, event: event.kind }, 'no tabId for provider event');
      return false;
    }
    const entry = this.tabs.get(tabId);
    if (!entry) {
      hookLog.debug({ providerId, tabId, event: event.kind }, 'no entry for provider event tab');
      return false;
    }
    const expectedProvider = getProviderByPanelType(entry.panelType);
    if (expectedProvider && expectedProvider.id !== providerId) {
      hookLog.debug(
        { providerId, expectedProviderId: expectedProvider.id, tabId, event: event.kind },
        'provider event panel mismatch',
      );
      return false;
    }
    if (providerId === claudeProvider.id && this.handleHookOfLiveTab(tabId, entry, event)) return true;
    this.handleTabWorkStateEvent(tabId, event);
    return true;
  }

  /**
   * The session file reports more than the hooks do, for example that a question was answered. Once it gives a
   * status, hooks only tell about compaction.
   */
  private handleHookOfLiveTab(tabId: string, entry: ITabStatusEntry, event: TAgentWorkStateEvent): boolean {
    const live = this.liveTabs.get(tabId);
    entry.lastHookAt = Date.now();
    if (!live) {
      if (event.kind === 'session-start') this.deliverPendingInputWithoutFile(tabId, entry);
      return false;
    }
    return live.session.status !== null && event.kind !== 'pre-compact' && event.kind !== 'post-compact';
  }

  applyAgentHookMeta(
    providerId: string,
    tmuxSession: string,
    meta: IAgentHookMetaPatch,
  ): { tabId: string; cliState: TCliState } | null {
    const tabId = this.findTabIdBySession(tmuxSession);
    if (!tabId) return null;
    const entry = this.tabs.get(tabId);
    if (!entry) return null;
    const expectedProvider = getProviderByPanelType(entry.panelType);
    if (expectedProvider && expectedProvider.id !== providerId) {
      hookLog.debug(
        { providerId, expectedProviderId: expectedProvider.id, tabId },
        'provider hook meta panel mismatch',
      );
      return null;
    }

    let changed = false;

    if (entry.agentProviderId !== providerId) {
      entry.agentProviderId = providerId;
      changed = true;
    }
    if (meta.sessionId !== undefined && entry.agentSessionId !== meta.sessionId) {
      entry.agentSessionId = meta.sessionId;
      changed = true;
    }
    if (meta.jsonlPath !== undefined && entry.jsonlPath !== meta.jsonlPath) {
      entry.jsonlPath = meta.jsonlPath;
      changed = true;
    }
    if (meta.clearMessages) {
      if (entry.agentSummary !== null) { entry.agentSummary = null; changed = true; }
      if (entry.lastUserMessage !== null) { entry.lastUserMessage = null; changed = true; }
      if (entry.lastAssistantMessage !== null) { entry.lastAssistantMessage = null; changed = true; }
    }
    if (meta.lastUserMessage !== undefined && entry.lastUserMessage !== meta.lastUserMessage) {
      entry.lastUserMessage = meta.lastUserMessage;
      changed = true;
    }
    if (meta.agentSummary !== undefined && entry.agentSummary !== meta.agentSummary) {
      entry.agentSummary = meta.agentSummary;
      changed = true;
    }
    if (meta.permissionRequest !== undefined && entry.permissionRequest !== meta.permissionRequest) {
      entry.permissionRequest = meta.permissionRequest;
      changed = true;
    }

    if (changed) {
      const provider = expectedProvider ?? getProvider(providerId);
      if (provider) {
        updateTabAgentState(entry.tmuxSession, provider, {
          ...(meta.sessionId !== undefined ? { sessionId: meta.sessionId } : {}),
          ...(meta.jsonlPath !== undefined ? { jsonlPath: meta.jsonlPath } : {}),
          ...(meta.agentSummary !== undefined || meta.clearMessages
            ? { summary: meta.clearMessages ? null : meta.agentSummary ?? null }
            : {}),
          ...(meta.lastUserMessage !== undefined || meta.clearMessages
            ? { lastUserMessage: meta.clearMessages ? null : meta.lastUserMessage ?? null }
            : {}),
        }).catch(() => {});
      }
      this.persistToLayout(entry);
      this.broadcastUpdate(tabId, entry);
    }

    return { tabId, cliState: entry.cliState };
  }

  private setCompacting(tabId: string, entry: ITabStatusEntry, since: number | null): void {
    const existingTimer = this.compactStaleTimers.get(tabId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.compactStaleTimers.delete(tabId);
    }

    if ((entry.compactingSince ?? null) === since) return;
    entry.compactingSince = since;
    this.broadcastUpdate(tabId, entry);

    if (since !== null) {
      const timer = setTimeout(() => {
        this.compactStaleTimers.delete(tabId);
        const e = this.tabs.get(tabId);
        if (!e || e.compactingSince !== since) return;
        e.compactingSince = null;
        hookLog.debug({ tabId }, 'compact stale, auto-cleared');
        this.broadcastUpdate(tabId, e);
      }, COMPACT_STALE_MS);
      this.compactStaleTimers.set(tabId, timer);
    }
  }

  removeTab(tabId: string): void {
    const entry = this.tabs.get(tabId);
    if (entry && (entry.cliState === 'busy' || entry.cliState === 'needs-input') && entry.lastUserMessage) {
      this.saveSessionHistory(tabId, entry, entry.busySince, true).catch((err) => {
        log.warn('Failed to save cancelled session history: %s', err);
      });
    }
    this.stopJsonlWatch(tabId);
    const compactTimer = this.compactStaleTimers.get(tabId);
    if (compactTimer) {
      clearTimeout(compactTimer);
      this.compactStaleTimers.delete(tabId);
    }
    this.tabs.delete(tabId);
    this.liveTabs.delete(tabId);
    this.resumingTabs.delete(tabId);
    this.pendingInputs.delete(tabId);
    this.broadcastRemove(tabId);
  }

  reconcileWorkspaceTabs(wsId: string, validTabIds: readonly string[]): void {
    const valid = new Set(validTabIds);
    for (const [tabId, entry] of this.tabs) {
      if (entry.workspaceId === wsId && !valid.has(tabId)) {
        this.removeTab(tabId);
      }
    }
  }

  removeWorkspaceTabs(wsId: string): void {
    for (const [tabId, entry] of this.tabs) {
      if (entry.workspaceId === wsId) {
        this.removeTab(tabId);
      }
    }
  }

  registerTab(tabId: string, entry: ITabStatusEntry): void {
    this.tabs.set(tabId, entry);
    this.broadcastUpdate(tabId, entry);
  }

  private handleTabWorkStateEvent(tabId: string, event: TAgentWorkStateEvent): void {
    const entry = this.tabs.get(tabId);
    if (!entry) return;
    switch (event.kind) {
      case 'session-start':
      case 'prompt-submit':
      case 'stop':
      case 'interrupt':
      case 'pre-compact':
      case 'post-compact':
        this.updateTabFromHook(entry.tmuxSession, event.kind);
        break;
      case 'notification':
        this.updateTabFromHook(entry.tmuxSession, 'notification', event.notificationType);
        break;
      case 'summary-update':
        if (entry.agentSummary !== event.summary) {
          entry.agentSummary = event.summary;
          this.broadcastUpdate(tabId, entry);
        }
        break;
      case 'last-user-message':
        if (entry.lastUserMessage !== event.message) {
          entry.lastUserMessage = event.message;
          this.broadcastUpdate(tabId, entry);
        }
        break;
    }
  }

  markAgentLaunch(tabId: string, options?: { resetAgentSession?: boolean }): void {
    const entry = this.tabs.get(tabId);
    if (!entry) return;
    entry.lastResumeOrStartedAt = Date.now();
    if (options?.resetAgentSession) {
      entry.agentSessionId = null;
      entry.jsonlPath = null;
      entry.agentSummary = null;
      entry.lastUserMessage = null;
      entry.lastAssistantMessage = null;
      entry.currentAction = null;
      entry.context = null;
      entry.permissionRequest = null;
      const existingWatcher = this.jsonlWatchers.get(tabId);
      if (existingWatcher) {
        existingWatcher.watcher.close();
        if (existingWatcher.debounceTimer) clearTimeout(existingWatcher.debounceTimer);
        this.jsonlWatchers.delete(tabId);
      }
      this.persistToLayout(entry);
      const provider = getProviderByPanelType(entry.panelType);
      if (provider) {
        updateTabAgentState(entry.tmuxSession, provider, {
          sessionId: null,
          jsonlPath: null,
          summary: null,
          lastUserMessage: null,
        }).catch(() => {});
      }
      this.broadcastUpdate(tabId, entry);
    }
    for (const delay of LAUNCH_READY_POLL_DELAYS_MS) {
      setTimeout(() => {
        this.poll().catch((err) => {
          log.error({ err, tabId }, 'Launch readiness poll error');
        });
      }, delay);
    }
  }

  addClient(ws: WebSocket): void {
    this.clients.add(ws);
    if (this.lastRateLimits && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'rate-limits:update', data: this.lastRateLimits }));
    }
  }

  removeClient(ws: WebSocket): void {
    this.clients.delete(ws);
  }

  private persistToLayout(entry: ITabStatusEntry): void {
    updateTabCliStatus(entry.tmuxSession, entry.cliState, entry.dismissedAt, !!entry.hasOpenQuestion).catch(() => {});
  }

  private broadcastUpdate(tabId: string, entry: ITabStatusEntry, exclude?: WebSocket): void {
    const msg: IStatusUpdateMessage = {
      type: 'status:update',
      tabId,
      cliState: entry.cliState,
      workspaceId: entry.workspaceId,
      tabName: entry.tabName,
      currentProcess: entry.currentProcess,
      paneTitle: entry.paneTitle,
      panelType: entry.panelType,
      terminalStatus: entry.terminalStatus,
      listeningPorts: entry.listeningPorts,
      agentProviderId: entry.agentProviderId,
      agentSummary: entry.agentSummary,
      lastUserMessage: entry.lastUserMessage,
      lastAssistantMessage: entry.lastAssistantMessage,
      currentAction: entry.currentAction,
      readyForReviewAt: entry.readyForReviewAt,
      busySince: entry.busySince,
      dismissedAt: entry.dismissedAt,
      agentSessionId: entry.agentSessionId,
      liveAgent: entry.liveAgent,
      asksUser: entry.asksUser,
      hasBackgroundWork: entry.hasBackgroundWork,
      context: entry.context,
      compactingSince: entry.compactingSince,
      permissionRequest: entry.permissionRequest,
      lastEvent: entry.lastEvent,
      eventSeq: entry.eventSeq,
    };
    this.broadcast(msg, exclude);
  }

  private broadcastRemove(tabId: string): void {
    const msg: IStatusUpdateMessage = {
      type: 'status:update',
      tabId,
      cliState: null,
      workspaceId: '',
      tabName: '',
    };
    this.broadcast(msg);
  }

  private static readonly BACKPRESSURE_LIMIT = 1024 * 1024;

  broadcast(event: object, exclude?: WebSocket): void {
    const msg = JSON.stringify(event);
    for (const ws of this.clients) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < StatusManager.BACKPRESSURE_LIMIT) {
        ws.send(msg);
      }
    }
  }

  private async resolveAndWatchJsonl(tabId: string, tmuxSession: string): Promise<void> {
    const entry = this.tabs.get(tabId);
    if (!entry || entry.jsonlPath) return;

    let jsonlPath: string | null = null;

    const parsed = parseSessionName(tmuxSession);
    if (parsed) {
      const layout = await readLayoutFile(resolveLayoutFile(parsed.wsId));
      if (layout) {
        const tab = collectAllTabs(layout.root).find((t) => t.sessionName === tmuxSession);
        const tabProvider = getProviderByPanelType(tab?.panelType);
        const tabSessionId = tab && tabProvider ? tabProvider.readSessionId(tab) : null;
        if (tab && tabProvider && tabSessionId) {
          if (tabProvider.id === CODEX_PROVIDER_ID) {
            jsonlPath = (await findCodexSessionById(tabSessionId))?.jsonlPath ?? null;
          } else {
            const cwd = await getSessionCwd(tmuxSession);
            if (cwd) {
              const candidate = `${cwdToProjectPath(cwd)}/${tabSessionId}.jsonl`;
              try {
                await fs.access(candidate);
                jsonlPath = candidate;
              } catch { /* noop */ }
            }
          }
        }

        if (tab?.lastUserMessage && entry.lastUserMessage !== tab.lastUserMessage) {
          entry.lastUserMessage = tab.lastUserMessage;
          this.broadcastUpdate(tabId, entry);
        }
      }
    }

    if (!jsonlPath) {
      const panePid = await getSessionPanePid(tmuxSession);
      if (panePid) {
        const { info } = await detectAnyActiveSession(panePid);
        jsonlPath = info.jsonlPath;
      }
    }

    if (!jsonlPath) return;

    entry.jsonlPath = jsonlPath;
    const provider = getProviderByPanelType(entry.panelType);
    if (provider) {
      entry.agentProviderId = provider.id;
      entry.agentSessionId = provider.sessionIdFromJsonlPath(jsonlPath) ?? entry.agentSessionId;
    }

    if ((entry.cliState === 'busy' || entry.cliState === 'needs-input') && !this.jsonlWatchers.has(tabId)) {
      this.startJsonlWatch(tabId, jsonlPath);
    }
  }

  private startJsonlWatch(tabId: string, jsonlPath: string): void {
    const existing = this.jsonlWatchers.get(tabId);
    if (existing?.jsonlPath === jsonlPath) return;
    if (existing) this.stopJsonlWatch(tabId);

    log.debug('startJsonlWatch tabId=%s path=%s', tabId, jsonlPath);
    try {
      const watcher = watch(jsonlPath, () => {
        const w = this.jsonlWatchers.get(tabId);
        if (!w) return;
        if (w.debounceTimer) clearTimeout(w.debounceTimer);
        w.debounceTimer = setTimeout(() => {
          this.onJsonlFileChange(tabId, jsonlPath).catch(() => {});
        }, JSONL_WATCH_DEBOUNCE_MS);
      });
      watcher.on('error', () => {
        this.stopJsonlWatch(tabId);
      });
      this.jsonlWatchers.set(tabId, { watcher, jsonlPath, debounceTimer: null });
    } catch {
      // file may not exist yet
    }
  }

  private stopJsonlWatch(tabId: string): void {
    const w = this.jsonlWatchers.get(tabId);
    if (!w) return;
    log.debug('stopJsonlWatch tabId=%s', tabId);
    if (w.debounceTimer) clearTimeout(w.debounceTimer);
    try { w.watcher.close(); } catch { /* noop */ }
    this.jsonlWatchers.delete(tabId);
  }

  private async onJsonlFileChange(tabId: string, jsonlPath: string): Promise<void> {
    const entry = this.tabs.get(tabId);
    if (!entry) {
      this.stopJsonlWatch(tabId);
      return;
    }
    const isActive = entry.cliState === 'busy' || entry.cliState === 'needs-input' || entry.cliState === 'unknown';
    if (!isActive && entry.cliState !== 'ready-for-review') {
      this.stopJsonlWatch(tabId);
      return;
    }

    this.showContext(tabId, entry, { force: false });
    const provider = providerOf(entry);
    if (!provider) return;
    const { currentAction, lastAssistantSnippet, reset, interrupted, lastEntryTs } = await provider.readRuntimeSnapshot(jsonlPath);
    if (entry.agentProviderId === CODEX_PROVIDER_ID || entry.panelType === 'codex-cli') {
      cacheCodexRateLimitsFromJsonl(jsonlPath).catch(() => {});
    }

    if (
      interrupted
      && entry.cliState === 'busy'
      && lastEntryTs !== null
      && lastEntryTs > (entry.lastInterruptTs ?? 0)
      && lastEntryTs > (entry.lastEvent?.at ?? 0)
    ) {
      entry.lastInterruptTs = lastEntryTs;
      hookLog.debug({ tabId, lastEntryTs }, 'synthetic interrupt from JSONL');
      this.updateTabFromHook(entry.tmuxSession, 'interrupt');
    }

    let changed = false;

    if (reset) {
      if (entry.currentAction !== null) { entry.currentAction = null; changed = true; }
      if (entry.lastAssistantMessage !== null) { entry.lastAssistantMessage = null; changed = true; }
    } else {
      if (currentAction !== null && currentAction.summary !== entry.currentAction?.summary) {
        entry.currentAction = currentAction;
        changed = true;
      }
      if (lastAssistantSnippet !== null && entry.lastAssistantMessage !== lastAssistantSnippet) {
        entry.lastAssistantMessage = lastAssistantSnippet;
        changed = true;
      }
    }

    if (changed) {
      this.broadcastUpdate(tabId, entry);
    }
  }

  shutdown(): void {
    this.stopPolling();
    this.rateLimitsWatcher?.stop();
    this.liveSessions.stop();
    for (const tabId of [...this.jsonlWatchers.keys()]) {
      this.stopJsonlWatch(tabId);
    }
    for (const ws of this.clients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1001, 'Server shutting down');
      }
    }
    this.clients.clear();
  }

  notifyLastUserMessage(sessionName: string, message: string): void {
    const parsed = parseSessionName(sessionName);
    if (!parsed) return;
    const entry = this.tabs.get(parsed.tabId);
    if (!entry || entry.lastUserMessage === message) return;
    entry.lastUserMessage = message;
    this.broadcastUpdate(parsed.tabId, entry);
  }

  private async sendWebPush(tabId: string, entry: ITabStatusEntry, pushType: 'review' | 'needs-input'): Promise<void> {
    const subs = await getSubscriptions();
    if (subs.length === 0) return;

    const keys = await getVAPIDKeys();
    webpush.setVapidDetails('https://github.com/am-consultingai/bluemux', keys.publicKey, keys.privateKey);

    const title = pushType === 'needs-input' ? 'Input Required' : 'Task Complete';
    const body = entry.lastUserMessage?.slice(0, 100) || entry.tabName || tabId;
    const ws = (await getWorkspaces()).workspaces.find((w) => w.id === entry.workspaceId);
    const providerId = entry.agentProviderId === 'codex' ? 'codex' : 'claude';
    const payload = JSON.stringify({
      title,
      body,
      tabId,
      workspaceId: entry.workspaceId,
      providerId,
      // Field name kept `claudeSessionId` for SW back-compat: existing service workers
      // (public/sw.js) read this key and a brief stale-SW window during upgrade would
      // break notifications if renamed.
      claudeSessionId: entry.agentSessionId ?? null,
      workspaceName: ws?.name ?? '',
      workspaceDir: ws?.directories[0] ?? null,
    });

    if (isAnyDeviceVisible()) return;
    for (const sub of subs) {
      try {
        await webpush.sendNotification(sub, payload);
      } catch (err: unknown) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 410 || status === 404) {
          await removeSubscription(sub.endpoint);
        }
        log.warn('Web push send error: %s', status);
      }
    }
  }
}

export const getStatusManager = (): StatusManager => {
  if (!g.__ptStatusManager) {
    const manager = new StatusManager();
    g.__ptStatusManager = manager;
    setLayoutReconciler({
      reconcileWorkspaceTabs: (wsId, validTabIds) => manager.reconcileWorkspaceTabs(wsId, validTabIds),
      removeWorkspaceTabs: (wsId) => manager.removeWorkspaceTabs(wsId),
    });
  }
  return g.__ptStatusManager;
};
