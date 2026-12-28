import { spawn, spawnSync, type ChildProcess } from 'child_process';
import fs from 'fs';
import fsp from 'fs/promises';
import http from 'http';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProcessIdentity } from '@/lib/process-utils';

vi.mock('@/lib/logger', () => ({
  createLogger: () => ({ debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }),
}));

const DEAD_PID = 2 ** 22 + 1;

let home: string;
let lockDir: string;
let lockFile: string;
let holder: ChildProcess;

const loadLock = async () => {
  vi.resetModules();
  return import('@/lib/lock');
};

const writeLock = (data: unknown): string => {
  const raw = typeof data === 'string' ? data : JSON.stringify(data);
  fs.writeFileSync(lockFile, raw);
  return raw;
};

const readLock = () => JSON.parse(fs.readFileSync(lockFile, 'utf-8'));

const claimFiles = () => fs.readdirSync(lockDir).filter((f) => f !== 'pmux.lock');

const expectRefused = async () => {
  const before = fs.readFileSync(lockFile, 'utf-8');
  const { acquireLock } = await loadLock();
  await expect(acquireLock(4000)).rejects.toThrow('exit 75');
  expect(fs.readFileSync(lockFile, 'utf-8')).toBe(before);
};

const expectAcquired = async () => {
  const { acquireLock } = await loadLock();
  await acquireLock(4000);
  expect(readLock()).toMatchObject({
    pid: process.pid,
    port: 4000,
    procId: await getProcessIdentity(process.pid),
  });
  expect(claimFiles()).toEqual([]);
};

const errorOutput = () => vi.mocked(console.error).mock.calls.flat().join('\n');

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-lock-'));
  lockDir = path.join(home, '.bluemux');
  lockFile = path.join(lockDir, 'pmux.lock');
  fs.mkdirSync(lockDir);
  vi.spyOn(os, 'homedir').mockReturnValue(home);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(process, 'exit').mockImplementation((code) => {
    throw new Error(`exit ${code}`);
  });
  holder = spawn('sleep', ['60']);
});

afterEach(() => {
  holder.kill('SIGKILL');
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('acquireLock', () => {
  it('takes a free lock and can be called again by the same process', async () => {
    const { acquireLock } = await loadLock();
    await acquireLock(4000);
    await acquireLock(0);
    expect(readLock()).toMatchObject({ pid: process.pid, port: 4000 });
  });

  it('reclaims the lock of a dead process', async () => {
    writeLock({ pid: DEAD_PID, port: 1, startedAt: 1, procId: 'x' });
    await expectAcquired();
  });

  it('refuses while the holder is alive, even when it does not answer health checks', async () => {
    writeLock({ pid: holder.pid, port: 1, startedAt: 1, procId: await getProcessIdentity(holder.pid!) });
    await expectRefused();
    expect(errorOutput()).toContain(`pid=${holder.pid}`);
    expect(errorOutput()).toContain(lockFile);
  });

  it('reclaims when the pid now belongs to another process', async () => {
    writeLock({ pid: holder.pid, port: 1, startedAt: 1, procId: 'earlier-boot:1' });
    await expectAcquired();
  });

  it('reclaims when the reused pid is our own', async () => {
    writeLock({ pid: process.pid, port: 1, startedAt: 1, procId: 'earlier-boot:1' });
    await expectAcquired();
  });

  it('refuses when the holder could not record its identity', async () => {
    writeLock({ pid: holder.pid, port: 1, startedAt: 1, procId: null });
    await expectRefused();
  });

  it('reclaims an older lock whose server does not answer', async () => {
    writeLock({ pid: holder.pid, port: 1, startedAt: 1 });
    await expectAcquired();
  });

  it('refuses for an older lock whose server is healthy', async () => {
    const server = http.createServer((_req, res) => res.end(JSON.stringify({ app: 'bluemux' })));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as { port: number };
    writeLock({ pid: holder.pid, port, startedAt: 1 });
    try {
      await expectRefused();
    } finally {
      server.close();
    }
  });

  it.each(['', '{"pid":', 'null'])('reclaims an unusable lock file: %j', async (raw) => {
    writeLock(raw);
    await expectAcquired();
  });

  it.skipIf(process.getuid?.() === 0)('keeps a lock file it may not read', async () => {
    writeLock({ pid: DEAD_PID, port: 1, startedAt: 1, procId: 'x' });
    fs.chmodSync(lockFile, 0);
    const { acquireLock } = await loadLock();
    await expect(acquireLock(4000)).rejects.toThrow('exit 1');
    expect(errorOutput()).toContain('no permission');
    expect(fs.existsSync(lockFile)).toBe(true);
  });

  it('refuses and names the claim file when another reclaim never finishes', async () => {
    const raw = writeLock({ pid: DEAD_PID, port: 1, startedAt: 1, procId: 'x' });
    const { acquireLock, claimPathFor } = await loadLock();
    fs.writeFileSync(claimPathFor(raw), '');
    await expect(acquireLock(4000)).rejects.toThrow('exit 1');
    expect(errorOutput()).toContain(claimPathFor(raw));
    expect(fs.readFileSync(lockFile, 'utf-8')).toBe(raw);
  });
});

describe('leftovers and unsupported file systems', () => {
  it('starts when a crash left a temp file that shares its inode with the lock', async () => {
    writeLock({ pid: DEAD_PID, port: 1, startedAt: 1, procId: 'x' });
    fs.linkSync(lockFile, `${lockFile}.${process.pid}.tmp`);
    await expectAcquired();
  });

  it('explains the problem when hard links are not supported', async () => {
    const { acquireLock } = await loadLock();
    vi.spyOn(fsp, 'link').mockRejectedValue(Object.assign(new Error('no'), { code: 'EPERM' }));
    await expect(acquireLock(4000)).rejects.toThrow('exit 1');
    expect(errorOutput()).toContain('hard links');
    expect(claimFiles()).toEqual([]);
  });
});

describe('reclaimLock', () => {
  it('leaves a lock alone that was replaced after being judged stale', async () => {
    const judged = JSON.stringify({ pid: DEAD_PID, port: 1, startedAt: 1, procId: 'x' });
    const replacement = writeLock({ pid: holder.pid, port: 2, startedAt: 2, procId: 'y' });
    fs.writeFileSync(`${lockFile}.${process.pid}.tmp`, 'ours');
    const { reclaimLock } = await loadLock();
    expect(await reclaimLock(judged)).toBe(false);
    expect(fs.readFileSync(lockFile, 'utf-8')).toBe(replacement);
  });
});

describe('classifyLockHolder', () => {
  it('fails closed when the identity of a live holder cannot be read', async () => {
    const { classifyLockHolder } = await loadLock();
    const data = { pid: holder.pid!, port: 1, startedAt: 1, procId: 'x' };
    expect(await classifyLockHolder(data, async () => null)).toBe('held');
  });
});

describe('updateLockPort and releaseLock', () => {
  it('records the real port and removes the lock on release', async () => {
    const { acquireLock, updateLockPort, releaseLock } = await loadLock();
    await acquireLock(0);
    updateLockPort(5000);
    expect(readLock().port).toBe(5000);
    releaseLock();
    expect(fs.existsSync(lockFile)).toBe(false);
  });

  it('never touches a lock that belongs to someone else', async () => {
    const { acquireLock, updateLockPort, releaseLock } = await loadLock();
    await acquireLock(4000);
    const foreign = writeLock({ pid: holder.pid, port: 1, startedAt: 1, procId: 'x' });
    updateLockPort(5000);
    releaseLock();
    expect(fs.readFileSync(lockFile, 'utf-8')).toBe(foreign);
  });
});

describe('concurrent starts', () => {
  const ROUNDS = 8;
  const CONTENDERS = 5;
  const root = path.resolve(__dirname, '../../..');
  const tsx = path.join(root, 'node_modules/tsx/dist/cli.mjs');
  const fixture = path.join(__dirname, 'fixtures/acquire-lock.ts');

  const contend = (cwdHome: string) => {
    const child = spawn(process.execPath, [tsx, fixture], {
      cwd: root,
      env: { ...process.env, HOME: cwdHome },
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const ready = new Promise<void>((resolve) => {
      child.stdout.on('data', (chunk: Buffer) => chunk.includes('ready') && resolve());
    });
    const won = new Promise<boolean>((resolve) => {
      child.stdout.on('data', (chunk: Buffer) => chunk.includes('acquired') && resolve(true));
      child.on('exit', () => resolve(false));
    });
    return { child, ready, won };
  };

  it('lets exactly one process win a stale lock', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      writeLock({ pid: DEAD_PID, port: 1, startedAt: round, procId: 'x' });
      const contenders = Array.from({ length: CONTENDERS }, () => contend(home));
      await Promise.all(contenders.map((c) => c.ready));
      contenders.forEach(({ child }) => child.stdin.write('go'));
      const results = await Promise.all(contenders.map((c) => c.won));
      expect(results.filter(Boolean)).toHaveLength(1);
      await Promise.all(contenders.map(({ child }) => new Promise<void>((resolve) => {
        if (child.exitCode !== null) return resolve();
        child.on('exit', () => resolve());
        child.stdin.end();
      })));
    }
  }, 60_000);
});

describe('getProcessIdentity', () => {
  it('is stable per process, differs between processes and is null for a dead one', async () => {
    const own = await getProcessIdentity(process.pid);
    expect(own).toBeTruthy();
    expect(await getProcessIdentity(process.pid)).toBe(own);
    expect(await getProcessIdentity(holder.pid!)).not.toBe(own);
    expect(await getProcessIdentity(DEAD_PID)).toBeNull();
  });

  it.runIf(process.platform === 'linux')('reads the start time of a process named with ") "', async () => {
    const binary = path.join(home, 'a) b (c');
    fs.copyFileSync(spawnSync('which', ['sleep'], { encoding: 'utf-8' }).stdout.trim(), binary);
    fs.chmodSync(binary, 0o755);
    const odd = spawn(binary, ['60']);
    try {
      await new Promise((resolve) => odd.once('spawn', resolve));
      expect(await getProcessIdentity(odd.pid!)).toMatch(/^[0-9a-f-]{36}:\d+$/);
    } finally {
      odd.kill('SIGKILL');
    }
  });

  it('does not depend on the time zone when read from ps', async () => {
    const { readPsProcessIdentity } = await import('@/lib/process-utils');
    vi.stubEnv('TZ', 'Asia/Tokyo');
    const tokyo = await readPsProcessIdentity(process.pid);
    vi.stubEnv('TZ', 'America/New_York');
    const newYork = await readPsProcessIdentity(process.pid);
    vi.unstubAllEnvs();
    expect(tokyo).toBeTruthy();
    expect(newYork).toBe(tokyo);
  });
});
