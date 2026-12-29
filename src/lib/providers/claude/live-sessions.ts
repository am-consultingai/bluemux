import fs from 'fs/promises';
import { watch, type FSWatcher } from 'fs';
import path from 'path';
import os from 'os';
import { createLogger } from '@/lib/logger';
import { isLinux } from '@/lib/platform';
import { getLinuxProcessStartTicks, getParentPid, getProcessArgs } from '@/lib/process-utils';

const log = createLogger('claude-live');

const SESSIONS_DIR = path.join(os.homedir(), '.claude', 'sessions');
const RESCAN_DELAY_MS = 100;
const MAX_ANCESTORS = 20;

export type TLiveClaudeStatus = 'busy' | 'waiting' | 'idle';

export interface ILiveClaudeSession {
  pid: number;
  sessionId: string;
  cwd: string;
  startedAt: number;
  /** null when Claude hasn't reported a status yet, or reports one we don't know. */
  status: TLiveClaudeStatus | null;
  statusUpdatedAt: number;
  hasBackgroundWork: boolean;
  /** Only if the user gave it. */
  name: string | null;
  nameSince: number;
}

interface ISessionFile {
  pid: number;
  sessionId: string;
  cwd: string;
  startedAt: number;
  kind?: string;
  entrypoint?: string;
  procStart?: string;
  tmux?: string;
  status?: string;
  statusUpdatedAt?: number;
  name?: string;
  nameSource?: string;
  nameSince?: number;
}

// `shell`: the turn is over and a background shell is still running
const STATUSES: Record<string, TLiveClaudeStatus> = { busy: 'busy', waiting: 'waiting', idle: 'idle', shell: 'idle' };

/** Claude Code leaves the files of killed processes behind, and their pids get reused. */
const isAlive = async (file: ISessionFile): Promise<boolean> => {
  if (isLinux && file.procStart) {
    return await getLinuxProcessStartTicks(file.pid) === String(file.procStart);
  }
  return (await getProcessArgs(file.pid))?.includes('claude') ?? false;
};

const isDescendantOfAny = async (pid: number, others: Set<number>): Promise<boolean> => {
  let current: number | null = pid;
  for (let i = 0; i < MAX_ANCESTORS; i++) {
    current = await getParentPid(current);
    if (!current || current <= 1) return false;
    if (others.has(current)) return true;
  }
  return false;
};

/** A Claude started by another one, for example from its shell, isn't what the tab shows. */
const pickForegroundSession = async (files: ISessionFile[]): Promise<ISessionFile> => {
  if (files.length === 1) return files[0];
  const pids = new Set(files.map((file) => file.pid));
  const isChild = await Promise.all(files.map((file) => isDescendantOfAny(file.pid, pids)));
  return files.filter((_, i) => !isChild[i]).sort((a, b) => b.startedAt - a.startedAt)[0] ?? files[0];
};

const toSession = (file: ISessionFile): ILiveClaudeSession => ({
  pid: file.pid,
  sessionId: file.sessionId,
  cwd: file.cwd,
  startedAt: file.startedAt,
  status: STATUSES[file.status ?? ''] ?? null,
  statusUpdatedAt: file.statusUpdatedAt ?? 0,
  hasBackgroundWork: file.status === 'shell',
  // `auto`, `derived` and `collision` are Claude's own ideas
  name: file.nameSource === 'user' && file.name ? file.name : null,
  nameSince: file.nameSince ?? 0,
});

const isSame = (a: ILiveClaudeSession | undefined, b: ILiveClaudeSession | undefined): boolean =>
  a?.pid === b?.pid
  && a?.sessionId === b?.sessionId
  && a?.status === b?.status
  && a?.statusUpdatedAt === b?.statusUpdatedAt
  && a?.hasBackgroundWork === b?.hasBackgroundWork
  && a?.name === b?.name;

type TOnChange = (tmuxSession: string, session: ILiveClaudeSession | null) => void;

/**
 * Follows the Claude processes that run in tmux through the files Claude Code keeps in ~/.claude/sessions.
 * That format is undocumented, so whatever doesn't look as expected is ignored. The files are only read.
 */
export class LiveClaudeSessions {
  private sessions = new Map<string, ILiveClaudeSession>();
  private files = new Map<string, ISessionFile>();
  private watcher: FSWatcher | null = null;
  private rescanTimer: ReturnType<typeof setTimeout> | null = null;
  private scanning: Promise<void> | null = null;
  private isStopped = false;
  private unknownStatuses = new Set<string>();
  /** Files of processes that ended, so that the many leftovers aren't checked on every change. */
  private ended = new Set<string>();

  constructor(private readonly onChange: TOnChange) {}

  get(tmuxSession: string): ILiveClaudeSession | null {
    return this.sessions.get(tmuxSession) ?? null;
  }

  /** Reads all files again and reports what changed. Also repairs missed watch events. */
  async refresh(): Promise<void> {
    this.startWatching();
    // A scan that is already running may have read a file before it changed
    if (this.scanning) await this.scanning;
    this.scanning ??= this.scan().finally(() => { this.scanning = null; });
    await this.scanning;
  }

  stop(): void {
    this.isStopped = true;
    if (this.rescanTimer) clearTimeout(this.rescanTimer);
    this.watcher?.close();
    this.watcher = null;
  }

  private startWatching(): void {
    if (this.watcher || this.isStopped) return;
    try {
      this.watcher = watch(SESSIONS_DIR, () => this.rescanSoon());
      this.watcher.on('error', () => {
        this.watcher?.close();
        this.watcher = null;
      });
    } catch {
      // Claude Code hasn't created the folder yet; the next refresh tries again
    }
  }

  private rescanSoon(): void {
    if (this.rescanTimer || this.isStopped) return;
    this.rescanTimer = setTimeout(() => {
      this.rescanTimer = null;
      this.refresh().catch((err) => log.warn({ err }, 'session scan failed'));
    }, RESCAN_DELAY_MS);
  }

  private async readFiles(): Promise<Map<string, ISessionFile>> {
    const names = (await fs.readdir(SESSIONS_DIR).catch(() => [] as string[])).filter((name) => name.endsWith('.json'));
    const files = new Map<string, ISessionFile>();
    await Promise.all(names.map(async (name) => {
      try {
        const file = JSON.parse(await fs.readFile(path.join(SESSIONS_DIR, name), 'utf-8')) as ISessionFile;
        if (file.pid && file.sessionId && file.cwd) files.set(name, file);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
        // Probably half written: keep what it said before, the rest of the write triggers another scan
        const previous = this.files.get(name);
        if (previous) files.set(name, previous);
      }
    }));
    return files;
  }

  private async scan(): Promise<void> {
    this.files = await this.readFiles();

    const byTmuxSession = new Map<string, ISessionFile[]>();
    await Promise.all([...this.files.values()].map(async (file) => {
      if (file.kind !== 'interactive' || file.entrypoint !== 'cli' || !file.tmux) return;
      const processKey = `${file.pid}:${file.procStart}:${file.startedAt}`;
      if (this.ended.has(processKey)) return;
      const tmuxSession = file.tmux.split(':')[0];
      if (!(await isAlive(file))) {
        // Checked once more if it was alive a moment ago, in case the check itself failed
        if (this.sessions.get(tmuxSession)?.pid !== file.pid) this.ended.add(processKey);
        return;
      }
      byTmuxSession.set(tmuxSession, [...(byTmuxSession.get(tmuxSession) ?? []), file]);
      if (file.status && !STATUSES[file.status] && !this.unknownStatuses.has(file.status)) {
        this.unknownStatuses.add(file.status);
        log.debug({ status: file.status }, 'unknown Claude session status');
      }
    }));

    const next = new Map<string, ILiveClaudeSession>();
    for (const [tmuxSession, files] of byTmuxSession) {
      next.set(tmuxSession, toSession(await pickForegroundSession(files)));
    }
    if (this.isStopped) return;

    const previous = this.sessions;
    this.sessions = next;
    for (const tmuxSession of new Set([...previous.keys(), ...next.keys()])) {
      const session = next.get(tmuxSession);
      if (!isSame(previous.get(tmuxSession), session)) this.onChange(tmuxSession, session ?? null);
    }
  }
}

/** All conversations open anywhere on this computer, also outside bluemux. */
export const findRunningSessionIds = async (): Promise<Set<string>> => {
  const names = (await fs.readdir(SESSIONS_DIR).catch(() => [] as string[])).filter((name) => name.endsWith('.json'));
  const ids = await Promise.all(names.map(async (name) => {
    try {
      const file = JSON.parse(await fs.readFile(path.join(SESSIONS_DIR, name), 'utf-8')) as ISessionFile;
      return file.pid && await isAlive(file) ? file.sessionId : null;
    } catch {
      return null;
    }
  }));
  return new Set(ids.filter((id): id is string => !!id));
};
