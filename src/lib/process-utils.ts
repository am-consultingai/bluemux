import fs from 'fs/promises';
import { execFile as execFileCb } from 'child_process';
import { promisify } from 'util';
import { isLinux } from '@/lib/platform';

const execFile = promisify(execFileCb);
const LSOF_TIMEOUT_MS = 5_000;

export const isProcessRunning = (pid: number): Promise<boolean> =>
  new Promise((resolve) => {
    execFileCb('ps', ['-p', String(pid)], (err) => {
      resolve(!err);
    });
  });

// pgrep and ps both exit with 1 when no process matches
const isNoMatch = (err: unknown): boolean => (err as { code?: unknown }).code === 1;

/** Unlike getChildPids, throws when the lookup itself fails. */
export const listChildPids = async (parentPid: number): Promise<number[]> => {
  try {
    const { stdout } = await execFile('pgrep', ['-P', String(parentPid)]);
    return stdout.trim().split('\n').map((s) => parseInt(s, 10)).filter((n) => !Number.isNaN(n));
  } catch (err) {
    if (isNoMatch(err)) return [];
    throw err;
  }
};

export const getChildPids = async (parentPid: number): Promise<number[]> =>
  listChildPids(parentPid).catch(() => []);

export const getProcessCwd = async (pid: number): Promise<string | null> => {
  if (isLinux) {
    try {
      return await fs.readlink(`/proc/${pid}/cwd`);
    } catch {
      return null;
    }
  }
  try {
    const { stdout } = await execFile('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']);
    const line = stdout.split('\n').find((l) => l.startsWith('n/'));
    return line ? line.slice(1) : null;
  } catch {
    return null;
  }
};

/** Fields of /proc/<pid>/stat, counted after the command name because that may contain spaces and parentheses. */
const readLinuxStatField = async (pid: number, index: number): Promise<string | null> => {
  try {
    const stat = await fs.readFile(`/proc/${pid}/stat`, 'utf-8');
    return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[index] ?? null;
  } catch {
    return null;
  }
};

/** Clock ticks between boot and the start of the process. Linux only. */
export const getLinuxProcessStartTicks = (pid: number): Promise<string | null> => readLinuxStatField(pid, 19);

export const getParentPid = async (pid: number): Promise<number | null> => {
  const raw = isLinux
    ? await readLinuxStatField(pid, 1)
    : await execFile('ps', ['-p', String(pid), '-o', 'ppid=']).then(({ stdout }) => stdout.trim(), () => null);
  const parsed = raw ? parseInt(raw, 10) : NaN;
  return Number.isNaN(parsed) ? null : parsed;
};

/** The folders of many processes at once: on macOS each lookup would start a program. */
export const getProcessCwds = async (pids: number[]): Promise<Map<number, string>> => {
  const known = pids.filter((pid) => pid > 0);
  const cwds = new Map<number, string>();
  if (known.length === 0) return cwds;

  if (isLinux) {
    await Promise.all(known.map(async (pid) => {
      const cwd = await getProcessCwd(pid);
      // Its folder was removed; the path saved before is still the better one
      if (cwd && !cwd.endsWith(' (deleted)')) cwds.set(pid, cwd);
    }));
    return cwds;
  }

  // lsof exits with an error if one of the processes is gone, but still prints the others
  const stdout = await execFile('lsof', ['-a', '-p', known.join(','), '-d', 'cwd', '-Fpn'], {
    timeout: LSOF_TIMEOUT_MS,
    // Without a UTF-8 locale it prints other letters as escapes
    env: { ...process.env, LC_ALL: 'en_US.UTF-8' },
  })
    .then((result) => result.stdout, (err: { stdout?: string }) => err.stdout ?? '');
  let pid = 0;
  for (const line of stdout.split('\n')) {
    if (line.startsWith('p')) pid = parseInt(line.slice(1), 10);
    else if (line.startsWith('n/')) cwds.set(pid, line.slice(1));
  }
  return cwds;
};

export const parseSemanticVersion = (stdout: string): string | null =>
  stdout.trim().match(/(\d+\.\d+[\d.]*)/)?.[1] ?? null;

/** Unlike getProcessArgs, returns null only when the process is gone and throws when the lookup fails. */
export const readProcessArgs = async (
  pid: number | string,
  options?: { timeoutMs?: number },
): Promise<string | null> => {
  try {
    const { stdout } = await execFile(
      'ps', ['-p', String(pid), '-o', 'args='],
      options?.timeoutMs ? { timeout: options.timeoutMs } : {},
    );
    return stdout.trim();
  } catch (err) {
    if (isNoMatch(err)) return null;
    throw err;
  }
};

export const getProcessArgs = async (
  pid: number | string,
  options?: { timeoutMs?: number },
): Promise<string | null> => readProcessArgs(pid, options).catch(() => null);

export const getProcessStartTimeMs = async (
  pid: number | string,
  options?: { timeoutMs?: number },
): Promise<number | null> => {
  try {
    const { stdout } = await execFile(
      'ps', ['-p', String(pid), '-o', 'lstart='],
      options?.timeoutMs ? { timeout: options.timeoutMs } : {},
    );
    const parsed = Date.parse(stdout.trim().replace(/\s+/g, ' '));
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

let bootId: string | null = null;

const readLinuxProcessIdentity = async (pid: number): Promise<string | null> => {
  try {
    bootId ??= (await fs.readFile('/proc/sys/kernel/random/boot_id', 'utf-8')).trim();
    const stat = await fs.readFile(`/proc/${pid}/stat`, 'utf-8');
    // comm (field 2) may itself contain spaces and parentheses, so fields are counted after its last ")"
    const startTime = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
    return startTime ? `${bootId}:${startTime}` : null;
  } catch {
    return null;
  }
};

export const readPsProcessIdentity = async (pid: number): Promise<string | null> => {
  try {
    const { stdout } = await execFile('ps', ['-p', String(pid), '-o', 'lstart='], {
      env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' },
      timeout: 5000,
    });
    return stdout.trim().replace(/\s+/g, ' ') || null;
  } catch {
    return null;
  }
};

/** Stays the same for the lifetime of a process and differs when its pid is reused. */
export const getProcessIdentity = (pid: number): Promise<string | null> =>
  isLinux ? readLinuxProcessIdentity(pid) : readPsProcessIdentity(pid);
