import fs from 'fs/promises';
import path from 'path';
import { sendResumeKeys } from '@/lib/auto-resume';
import { toClaudeName } from '@/lib/claude-rename';
import { getConfig } from '@/lib/config-store';
import {
  addTabToPane,
  collectPanes,
  forgetWaitingClaude,
  markClaudeResumeWaiting,
  readLayoutFile,
  resolveLayoutFile,
  updateTabClaudeResume,
} from '@/lib/layout-store';
import { createLogger } from '@/lib/logger';
import { claudeProvider } from '@/lib/providers/claude';
import { readLastPrompt } from '@/lib/providers/claude/last-prompt';
import { findRunningSessionIds } from '@/lib/providers/claude/live-sessions';
import { isClaudeRunning } from '@/lib/providers/claude/session-detection';
import { cwdToProjectPath, findClaudeTranscript } from '@/lib/session-list';
import { getStatusManager } from '@/lib/status-manager';
import { broadcastSync } from '@/lib/sync-server';
import { createSession, getSessionPanePid, hasSession } from '@/lib/tmux';
import { getWorkspaces } from '@/lib/workspace-store';
import type { IRestorableConversation, IRestoreState } from '@/types/restore';
import type { IClaudeResume, ITab } from '@/types/terminal';

const log = createLogger('restore');

const MAX_STARTING = 3;
const CHECK_INTERVAL_MS = 500;
/** A Claude that asks for a login or for trust doesn't appear, and shouldn't hold up the others. */
const STARTING_MS = 15_000;
const CLAIM_MS = 60_000;
/** After a tmux reset the old Claude takes a moment to end. */
const STILL_RUNNING_MS = 5_000;
const MAX_NAME_COLS = 120;
const TRANSCRIPT_HEAD_SIZE = 256 * 1024;

interface IRestoreStore {
  /** Tabs being restored, so that nobody starts them twice. `started`: its terminal exists. */
  claims: Map<string, 'queued' | 'started'>;
  /** What the claimed tabs start: two tabs can hold the same conversation. */
  startingIds: Map<string, string>;
  queue: string[];
  starting: number;
  creating: Promise<void>;
  isAnswered: boolean;
}

const g = globalThis as unknown as { __ptRestoreStore?: IRestoreStore };
if (!g.__ptRestoreStore) {
  g.__ptRestoreStore = { claims: new Map(), startingIds: new Map(), queue: [], starting: 0, creating: Promise.resolve(), isAnswered: false };
}
const store = g.__ptRestoreStore;

interface ISavedConversation {
  workspaceId: string;
  workspaceName: string;
  paneId: string;
  tab: ITab;
  resume: IClaudeResume;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const waitUntil = async (check: () => boolean | Promise<boolean>, timeoutMs: number): Promise<boolean> => {
  const deadline = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() >= deadline) return false;
    await sleep(CHECK_INTERVAL_MS);
  }
  return true;
};

const readSavedConversations = async (): Promise<ISavedConversation[]> => {
  const { workspaces } = await getWorkspaces();
  const saved: ISavedConversation[] = [];
  for (const { id, name } of workspaces) {
    const layout = await readLayoutFile(resolveLayoutFile(id));
    if (!layout) continue;
    for (const pane of collectPanes(layout.root)) {
      for (const tab of pane.tabs) {
        if (!tab.claudeResume || (tab.panelType && tab.panelType !== 'terminal')) continue;
        saved.push({ workspaceId: id, workspaceName: name, paneId: pane.id, tab, resume: tab.claudeResume });
      }
    }
  }
  return saved;
};

const isFolder = (dir: string): Promise<boolean> =>
  fs.stat(dir).then((stat) => stat.isDirectory(), () => false);

const readFoldersInTranscript = async (transcript: string): Promise<Set<string>> => {
  const handle = await fs.open(transcript, 'r');
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(TRANSCRIPT_HEAD_SIZE), 0, TRANSCRIPT_HEAD_SIZE, 0);
    const folders = new Set<string>();
    for (const line of buffer.subarray(0, bytesRead).toString('utf-8').split('\n')) {
      try {
        const { cwd } = JSON.parse(line) as { cwd?: string };
        if (cwd) folders.add(cwd);
      } catch {
        // the last line is usually cut
      }
    }
    return folders;
  } finally {
    await handle.close();
  }
};

/** Claude finds a conversation only from the folder whose project holds it. */
const findResumeFolder = async (transcript: string, savedCwd: string | null): Promise<string | null> => {
  const project = path.dirname(transcript);
  const candidates = [...(savedCwd ? [savedCwd] : []), ...await readFoldersInTranscript(transcript)];
  for (const cwd of candidates) {
    if (cwdToProjectPath(cwd) === project && await isFolder(cwd)) return cwd;
  }
  return null;
};

const isClaudeInTerminal = async (tmuxSession: string): Promise<boolean> => {
  const panePid = await getSessionPanePid(tmuxSession);
  return !!panePid && await isClaudeRunning(panePid);
};

const isWaiting = async ({ tab, resume }: ISavedConversation): Promise<boolean> =>
  !!resume.isWaiting || !(await hasSession(tab.sessionName));

const describe = async (
  saved: ISavedConversation,
  runningIds: Set<string>,
): Promise<IRestorableConversation | null> => {
  const { tab, resume } = saved;
  // One that never got a prompt has no transcript either
  const transcript = await findClaudeTranscript(resume.cwd ?? '/', resume.sessionId);
  if (!transcript) return null;
  const [folder, lastPrompt, { mtimeMs }] = await Promise.all([
    findResumeFolder(transcript, resume.cwd),
    readLastPrompt(transcript, 0),
    fs.stat(transcript),
  ]);
  const isRunning = runningIds.has(resume.sessionId) || await isClaudeInTerminal(tab.sessionName);
  const blockedBy = isRunning ? 'running' : folder ? undefined : 'folder-missing';
  return {
    tabId: tab.id,
    workspaceId: saved.workspaceId,
    workspaceName: saved.workspaceName,
    tabName: tab.name || tab.title || '',
    cwd: folder ?? resume.cwd,
    lastPrompt,
    lastActiveAt: mtimeMs,
    ...(blockedBy ? { blockedBy } : {}),
  };
};

export const getRestoreState = async (): Promise<IRestoreState> => {
  if ((await getConfig()).restoreSessions === 'off') return { items: [], isAnswered: true };

  const items: IRestorableConversation[] = [];
  const seenIds = new Set<string>();
  const isStartingElsewhere = ({ tab, resume }: ISavedConversation) =>
    [...store.startingIds].some(([tabId, sessionId]) => tabId !== tab.id && sessionId === resume.sessionId);
  let runningIds: Set<string> | null = null;
  for (const saved of await readSavedConversations()) {
    const claim = store.claims.get(saved.tab.id);
    if (claim === 'started' || seenIds.has(saved.resume.sessionId) || isStartingElsewhere(saved)) continue;
    if (!(await isWaiting(saved))) continue;
    runningIds ??= await findRunningSessionIds();
    try {
      const item = await describe(saved, runningIds);
      if (!item) continue;
      seenIds.add(saved.resume.sessionId);
      items.push(claim ? { ...item, isRestoring: true } : item);
    } catch (err) {
      log.warn({ err, tabId: saved.tab.id }, 'conversation could not be read');
    }
  }
  return { items, isAnswered: store.isAnswered };
};

/** One after the other, because the first one starts the tmux server. */
const createTerminal = (tmuxSession: string, cwd: string): Promise<void> => {
  const created = store.creating.then(async () => {
    if (!(await hasSession(tmuxSession))) await createSession(tmuxSession, 80, 24, cwd);
  });
  store.creating = created.catch(() => {});
  return created;
};

const release = (...tabIds: string[]): void => {
  for (const tabId of tabIds) {
    store.claims.delete(tabId);
    store.startingIds.delete(tabId);
  }
  broadcastSync({ type: 'restore' });
};

/** The user already works in the terminal of the tab, so the conversation gets a tab of its own. */
const moveToNewTab = async ({ workspaceId, paneId, tab, resume }: ISavedConversation, cwd: string): Promise<ITab> => {
  const newTab = await addTabToPane(workspaceId, paneId, tab.nameFrom ? '' : tab.name, cwd, 'terminal');
  if (!newTab) throw new Error('the pane is gone');
  store.claims.set(newTab.id, 'started');
  try {
    await updateTabClaudeResume(newTab.sessionName, { sessionId: resume.sessionId, cwd, isWaiting: true });
  } catch (err) {
    release(newTab.id);
    throw err;
  }
  await forgetWaitingClaude(tab.sessionName, resume.sessionId);
  getStatusManager().registerTab(newTab.id, {
    cliState: 'inactive',
    workspaceId,
    tabName: newTab.name,
    tmuxSession: newTab.sessionName,
    panelType: newTab.panelType,
    agentProviderId: claudeProvider.id,
    agentSessionId: resume.sessionId,
    lastEvent: null,
    eventSeq: 0,
  });
  broadcastSync({ type: 'layout', workspaceId });
  return newTab;
};

const startConversation = async (tabId: string): Promise<{ tab: ITab; sessionId: string; cwd: string } | null> => {
  const saved = (await readSavedConversations()).find(({ tab }) => tab.id === tabId);
  if (!saved || !(await isWaiting(saved))) return null;
  const { tab, resume, workspaceId } = saved;
  if ([...store.startingIds.values()].includes(resume.sessionId)) return null;
  store.startingIds.set(tabId, resume.sessionId);

  const transcript = await findClaudeTranscript(resume.cwd ?? '/', resume.sessionId);
  const cwd = transcript && await findResumeFolder(transcript, resume.cwd);
  if (!cwd) return null;
  const hasEnded = await waitUntil(async () => !(await findRunningSessionIds()).has(resume.sessionId), STILL_RUNNING_MS);
  if (!hasEnded || await isClaudeInTerminal(tab.sessionName)) return null;

  let target = tab;
  if (await hasSession(tab.sessionName)) {
    target = await moveToNewTab(saved, cwd);
  } else {
    await markClaudeResumeWaiting(tab.sessionName);
    await createTerminal(tab.sessionName, cwd);
  }
  store.claims.set(tabId, 'started');
  broadcastSync({ type: 'restore' });

  getStatusManager().expectResume(target.id, resume.sessionId);
  const isSent = await sendResumeKeys({
    workspaceId,
    tabId: target.id,
    tmuxSession: target.sessionName,
    sessionId: resume.sessionId,
    provider: claudeProvider,
    isNewSession: true,
    ...(tab.name && !tab.nameFrom && (await getConfig()).syncTabNames !== false ? { name: toClaudeName(tab.name, MAX_NAME_COLS) } : {}),
  });
  if (!isSent) {
    release(target.id);
    return null;
  }
  return { tab: target, sessionId: resume.sessionId, cwd };
};

const restoreTab = async (tabId: string): Promise<void> => {
  const startedAt = Date.now();
  const started = await startConversation(tabId).catch((err) => {
    log.error(`Restore failed: ${tabId} — ${err instanceof Error ? err.message : err}`);
    return null;
  });
  if (!started) {
    release(tabId);
    return;
  }

  const { tab, sessionId, cwd } = started;
  const hasAppeared = () => getStatusManager().hasAgentStarted(tab.id, startedAt);
  const finish = async (isRunning: boolean): Promise<void> => {
    try {
      if (isRunning) {
        const live = getStatusManager().getLiveAgent(tab.id);
        await updateTabClaudeResume(tab.sessionName, { sessionId: live?.sessionId ?? sessionId, cwd });
      } else {
        log.warn(`Claude did not appear: ${tab.sessionName}`);
        // With a login or trust question in the tab, the user sees what to do. Otherwise ask again.
        if (!(await isClaudeInTerminal(tab.sessionName))) store.isAnswered = false;
      }
    } finally {
      release(tabId, tab.id);
    }
  };

  if (await waitUntil(hasAppeared, STARTING_MS)) {
    await finish(true);
    return;
  }
  waitUntil(hasAppeared, CLAIM_MS - STARTING_MS)
    .then(finish)
    .catch((err) => log.warn({ err }, 'restore could not be finished'));
};

const startNext = (): void => {
  while (store.starting < MAX_STARTING && store.queue.length > 0) {
    const tabId = store.queue.shift()!;
    store.starting++;
    restoreTab(tabId)
      .catch((err) => log.error(`Restore failed: ${tabId} — ${err instanceof Error ? err.message : err}`))
      .finally(() => {
        store.starting--;
        startNext();
      });
  }
};

/** Claims the tabs before anything else, so a second request for them does nothing. */
export const restoreTabs = (tabIds: string[]): void => {
  for (const tabId of tabIds) {
    if (store.claims.has(tabId)) continue;
    store.claims.set(tabId, 'queued');
    store.queue.push(tabId);
  }
  broadcastSync({ type: 'restore' });
  startNext();
};

export const forgetTabs = async (tabIds: string[]): Promise<void> => {
  const conversations = await readSavedConversations();
  const chosenIds = new Set(conversations.filter(({ tab }) => tabIds.includes(tab.id)).map(({ resume }) => resume.sessionId));
  for (const saved of conversations) {
    if (!chosenIds.has(saved.resume.sessionId) || store.claims.has(saved.tab.id) || !(await isWaiting(saved))) continue;
    await markClaudeResumeWaiting(saved.tab.sessionName);
    await forgetWaitingClaude(saved.tab.sessionName, saved.resume.sessionId);
  }
};

export const setAnswered = (isAnswered: boolean): void => {
  store.isAnswered = isAnswered;
  broadcastSync({ type: 'restore' });
};

/** Before the status manager looks at the tabs: a terminal that is gone means that the user didn't end Claude. */
export const findLostTerminals = async (): Promise<void> => {
  for (const saved of await readSavedConversations()) {
    if (await hasSession(saved.tab.sessionName)) continue;
    await markClaudeResumeWaiting(saved.tab.sessionName)
      .catch((err) => log.error(`Saving failed: ${saved.tab.sessionName} — ${err instanceof Error ? err.message : err}`));
  }
};

export const restoreAfterStart = async (): Promise<void> => {
  if ((await getConfig()).restoreSessions === 'all' && (await claudeProvider.preflight()).installed) {
    const { items } = await getRestoreState();
    restoreTabs(items.filter(({ blockedBy }) => blockedBy !== 'folder-missing').map(({ tabId }) => tabId));
  }
  setAnswered(false);
};
