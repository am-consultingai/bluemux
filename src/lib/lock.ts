import { createHash } from 'crypto';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import os from 'os';
import http from 'http';
import { createLogger } from '@/lib/logger';
import { getProcessIdentity } from '@/lib/process-utils';

const log = createLogger('lock');

const BASE_DIR = path.join(os.homedir(), '.bluemux');
const LOCK_FILE = path.join(BASE_DIR, 'pmux.lock');
const TEMP_FILE = `${LOCK_FILE}.${process.pid}.tmp`;
const MAX_ATTEMPTS = 20;
const RETRY_DELAY_MS = 100;
const NO_HARD_LINK_CODES = new Set(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS']);

interface ILockData {
  pid: number;
  port: number;
  startedAt: number;
  /** Missing in locks written by older versions. */
  procId?: string | null;
}

export type TLockHolder = 'stale' | 'held' | 'legacy';

interface ILockFile {
  raw: string;
  data: ILockData | null;
}

export class LockError extends Error {}

class LockHeldError extends LockError {}

/** The systemd unit written by bin/service.js doesn't restart after this one. */
const ALREADY_RUNNING_STATUS = 75;

let ownLock: ILockData | null = null;

const errorCode = (err: unknown): string | undefined => (err as NodeJS.ErrnoException).code;

const serialize = (data: ILockData): string => JSON.stringify(data, null, 2) + '\n';

const parseLock = (raw: string): ILockData | null => {
  try {
    const data = JSON.parse(raw) as ILockData | null;
    return Number.isInteger(data?.pid) && data!.pid > 0 ? data : null;
  } catch {
    return null;
  }
};

const readLock = async (): Promise<ILockFile | null> => {
  try {
    const raw = await fsp.readFile(LOCK_FILE, 'utf-8');
    return { raw, data: parseLock(raw) };
  } catch (err) {
    if (errorCode(err) === 'ENOENT') return null;
    throw err;
  }
};

const linkIfAbsent = async (target: string): Promise<boolean> => {
  try {
    await fsp.link(TEMP_FILE, target);
    return true;
  } catch (err) {
    const code = errorCode(err);
    if (code === 'EEXIST') return false;
    if (code && NO_HARD_LINK_CODES.has(code)) {
      throw new LockError(`bluemux needs hard links for its lock file, and ${BASE_DIR} does not support them (${code}).`);
    }
    throw err;
  }
};

const isPidAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return errorCode(err) === 'EPERM';
  }
};

const checkHealth = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, { timeout: 2000 }, (res) => {
      let body = '';
      res.on('data', (chunk: Buffer) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          resolve(data.app === 'bluemux');
        } catch {
          resolve(false);
        }
      });
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });

/**
 * Health is deliberately not consulted for locks that carry an identity: a live server can fail it
 * while starting up or while its event loop is busy.
 */
export const classifyLockHolder = async (
  data: ILockData,
  readIdentity: (pid: number) => Promise<string | null> = getProcessIdentity,
): Promise<TLockHolder> => {
  if (!isPidAlive(data.pid)) return 'stale';
  if (data.procId === undefined) return 'legacy';
  if (data.procId === null) return 'held';
  const current = await readIdentity(data.pid);
  return current === null || current === data.procId ? 'held' : 'stale';
};

const isStale = async (lock: ILockFile): Promise<boolean> => {
  if (!lock.data) return true;
  const holder = await classifyLockHolder(lock.data);
  if (holder === 'legacy') return !(await checkHealth(lock.data.port));
  return holder === 'stale';
};

export const claimPathFor = (raw: string): string =>
  `${LOCK_FILE}.reclaim-${createHash('sha256').update(raw).digest('hex').slice(0, 16)}`;

/**
 * Replaces a lock judged stale. Only the process holding the claim for that exact lock may remove it,
 * otherwise two starters could each delete the other's fresh lock and both believe they own it.
 */
export const reclaimLock = async (staleRaw: string): Promise<boolean> => {
  const claimPath = claimPathFor(staleRaw);
  if (!(await linkIfAbsent(claimPath))) return false;
  try {
    if ((await readLock())?.raw !== staleRaw) return false;
    await fsp.unlink(LOCK_FILE);
    return await linkIfAbsent(LOCK_FILE);
  } finally {
    await fsp.rm(claimPath, { force: true });
  }
};

const heldMessage = ({ pid, port }: ILockData): string =>
  [
    `bluemux is already running (pid=${pid}${port ? `, http://localhost:${port}` : ''})`,
    `If that process is not bluemux, remove ${LOCK_FILE} and try again.`,
  ].join('\n');

const takeLock = async (): Promise<void> => {
  let lastRaw = '';
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (await linkIfAbsent(LOCK_FILE)) return;

    const existing = await readLock();
    if (!existing) continue;
    if (!(await isStale(existing))) throw new LockHeldError(heldMessage(existing.data!));

    lastRaw = existing.raw;
    log.warn(`Stale lock found (pid=${existing.data?.pid ?? 'unknown'}), reclaiming`);
    if (await reclaimLock(existing.raw)) return;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }
  throw new LockError(
    [
      'Another bluemux seems to be starting and holds the lock.',
      `If none is, remove ${claimPathFor(lastRaw)} and try again.`,
    ].join('\n'),
  );
};

const writeAndTakeLock = async (data: ILockData): Promise<void> => {
  try {
    // A leftover from a crashed process with our pid may share its inode with the lock
    await fsp.rm(TEMP_FILE, { force: true });
    await fsp.writeFile(TEMP_FILE, serialize(data), { mode: 0o600 });
    await takeLock();
  } finally {
    await fsp.rm(TEMP_FILE, { force: true });
  }
};

export const acquireLock = async (port: number): Promise<void> => {
  if (ownLock) {
    log.debug('Lock already held by this process');
    return;
  }

  const data: ILockData = {
    pid: process.pid,
    port,
    startedAt: Date.now(),
    procId: await getProcessIdentity(process.pid),
  };

  try {
    await fsp.mkdir(BASE_DIR, { recursive: true });
    await writeAndTakeLock(data);
    ownLock = data;
    log.debug(`Lock acquired (pid=${process.pid})`);
  } catch (err) {
    if (err instanceof LockError) {
      console.error(`\x1b[31m${err.message}\x1b[0m`);
      process.exit(err instanceof LockHeldError ? ALREADY_RUNNING_STATUS : 1);
    }
    if (errorCode(err) === 'EACCES' || errorCode(err) === 'EPERM' || errorCode(err) === 'EROFS') {
      console.error(`\x1b[31mCannot acquire lock: no permission for ${LOCK_FILE}.\x1b[0m`);
      console.error('If you previously ran bluemux with sudo, remove the lock file manually:');
      console.error(`  sudo rm ${LOCK_FILE}`);
      process.exit(1);
    }
    throw err;
  }
};

const ownsLockFile = (): boolean => {
  if (!ownLock) return false;
  try {
    const data = parseLock(fs.readFileSync(LOCK_FILE, 'utf-8'));
    return data?.pid === ownLock.pid && data.procId === ownLock.procId;
  } catch {
    return false;
  }
};

/** Synchronous on purpose: a shutdown must not release the lock between the owner check and the rename. */
export const updateLockPort = (port: number): void => {
  if (!ownLock || !ownsLockFile()) return;
  const updated = { ...ownLock, port };
  fs.writeFileSync(TEMP_FILE, serialize(updated), { mode: 0o600 });
  fs.renameSync(TEMP_FILE, LOCK_FILE);
  ownLock = updated;
};

export const releaseLock = (): void => {
  if (ownsLockFile()) fs.rmSync(LOCK_FILE, { force: true });
  ownLock = null;
};

export const registerLockCleanup = (): void => {
  process.on('exit', releaseLock);
};
