import { readLayoutFile, resolveLayoutFile, collectAllTabs, markClaudeResumeWaiting } from '@/lib/layout-store';
import { claudeProvider } from '@/lib/providers/claude';
import { hasSession, createSession, resolveExistingDir, getPaneCurrentCommand, getSessionPanePid, sendKeysSeparated } from '@/lib/tmux';
import { getWorkspaces } from '@/lib/workspace-store';
import { getProviderByPanelType, getProviderByProcessName } from '@/lib/providers';
import type { IAgentPreflight, IAgentProvider } from '@/lib/providers/types';
import { getStatusManager } from '@/lib/status-manager';
import { getChildPids, getProcessArgs } from '@/lib/process-utils';
import { createLogger } from '@/lib/logger';

const log = createLogger('auto-resume');

const SHELL_READY_DELAY_MS = 500;
const SHELL_READY_TIMEOUT_MS = 15_000;
const SAFE_SHELLS = new Set(['bash', 'zsh', 'fish', 'sh', 'dash']);

interface IAutoResumeTarget {
  workspaceId: string;
  tabId: string;
  tmuxSession: string;
  sessionId: string;
  provider: IAgentProvider;
  cwd?: string;
  isNewSession?: boolean;
}

const findAutoResumeTargets = async (): Promise<IAutoResumeTarget[]> => {
  const { workspaces } = await getWorkspaces();
  const targets: IAutoResumeTarget[] = [];
  const preflightByProvider = new Map<string, IAgentPreflight>();

  const getProviderPreflight = async (provider: IAgentProvider): Promise<IAgentPreflight> => {
    const cached = preflightByProvider.get(provider.id);
    if (cached) return cached;
    const status = await provider.preflight();
    preflightByProvider.set(provider.id, status);
    return status;
  };

  for (const ws of workspaces) {
    const layout = await readLayoutFile(resolveLayoutFile(ws.id));
    if (!layout) continue;

    const tabs = collectAllTabs(layout.root);
    for (const tab of tabs) {
      const isTerminal = !tab.panelType || tab.panelType === 'terminal';
      const provider = isTerminal ? claudeProvider : getProviderByPanelType(tab.panelType);
      if (!provider) continue;

      const claudeResume = isTerminal ? tab.claudeResume : undefined;
      if (isTerminal) {
        // Whoever closed Claude in a terminal that still exists doesn't want it typed in there again
        if (!claudeResume || await hasSession(tab.sessionName)) continue;
        await markClaudeResumeWaiting(tab.sessionName)
          .catch((err) => log.error(`Saving failed: ${tab.sessionName} — ${err instanceof Error ? err.message : err}`));
        if (claudeResume.isAutomatic === false) continue;
        const cwd = claudeResume.cwd ?? ws.directories[0];
        if (!cwd || await resolveExistingDir(cwd) !== cwd) continue;
      }

      const preflight = await getProviderPreflight(provider);
      if (!preflight.installed) {
        const reason = provider.id === 'claude' && preflight.binaryPath ? 'PATH not configured' : 'not installed';
        log.info(`Skip resume for ${provider.id} tab ${tab.id}: ${reason}`);
        continue;
      }
      const sessionId = claudeResume?.sessionId ?? provider.readSessionId(tab);
      if (!sessionId) continue;
      targets.push({
        workspaceId: ws.id,
        tabId: tab.id,
        tmuxSession: tab.sessionName,
        sessionId,
        provider,
        ...(claudeResume ? { cwd: claudeResume.cwd ?? ws.directories[0] } : {}),
      });
    }
  }

  return targets;
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const fetchForegroundArgs = async (tmuxSession: string): Promise<string[] | undefined> => {
  const panePid = await getSessionPanePid(tmuxSession);
  if (!panePid) return undefined;
  const childPids = await getChildPids(panePid);
  for (const cpid of childPids) {
    const argsStr = await getProcessArgs(cpid);
    if (argsStr) return argsStr.split(/\s+/);
  }
  return undefined;
};

/** Start-up files can run other programs for a while, especially right after a boot. */
const waitForShell = async (tmuxSession: string): Promise<void> => {
  const deadline = Date.now() + SHELL_READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const command = await getPaneCurrentCommand(tmuxSession);
    if (command && SAFE_SHELLS.has(command)) return;
    await sleep(SHELL_READY_DELAY_MS);
  }
};

const sendResumeKeys = async (target: IAutoResumeTarget): Promise<boolean> => {
  try {
    if (target.isNewSession) await waitForShell(target.tmuxSession);
    const command = await getPaneCurrentCommand(target.tmuxSession);
    if (!command) {
      log.warn(`Cannot check process: ${target.tmuxSession}`);
      return false;
    }

    if (!SAFE_SHELLS.has(command)) {
      const args = command === 'node' ? await fetchForegroundArgs(target.tmuxSession) : undefined;
      const runningProvider = getProviderByProcessName(command, args);
      if (runningProvider && runningProvider.id === target.provider.id) {
        log.debug(`${target.provider.displayName} already running, skip: ${target.tmuxSession}`);
        return true;
      }
      log.debug(`Non-shell process running (${command}), skip: ${target.tmuxSession}`);
      return false;
    }

    const resumeCmd = await target.provider.buildResumeCommand(target.sessionId, {
      workspaceId: target.workspaceId,
    });
    log.debug(`Sending resume: ${target.tmuxSession} → ${target.sessionId}`);
    await sendKeysSeparated(target.tmuxSession, resumeCmd);
    getStatusManager().markAgentLaunch(target.tabId);

    return true;
  } catch (err) {
    log.error(`Failed: ${target.tmuxSession} — ${err instanceof Error ? err.message : err}`);
    return false;
  }
};

/** Sequential, because the first createSession starts the tmux server. */
const createMissingSessions = async (targets: IAutoResumeTarget[]): Promise<void> => {
  for (const target of targets) {
    if (!(await hasSession(target.tmuxSession))) {
      log.debug(`No tmux session, creating new: ${target.tmuxSession}`);
      try {
        await createSession(target.tmuxSession, 80, 24, target.cwd);
        target.isNewSession = true;
      } catch (err) {
        log.error(`Session creation failed: ${target.tmuxSession} — ${err instanceof Error ? err.message : err}`);
      }
    }
  }
};

/**
 * Returns the tabs whose agent is being resumed. Their tmux sessions exist by then, so a page that connects
 * right after the start doesn't open a plain shell in another folder first.
 */
export const autoResumeOnStartup = async (): Promise<string[]> => {
  const targets = await findAutoResumeTargets();
  if (targets.length === 0) return [];

  log.debug(`${targets.length} surface(s) auto-resume started`);
  await createMissingSessions(targets);

  const resumeAll = async (): Promise<void> => {
    if (targets.some((target) => target.isNewSession)) await sleep(SHELL_READY_DELAY_MS);
    await Promise.allSettled(targets.map((target) => sendResumeKeys(target)));
    log.debug('Auto-resume complete');
  };
  resumeAll().catch((err) => log.error(`Auto-resume error: ${err instanceof Error ? err.message : err}`));
  return targets.map((target) => target.tabId);
};
