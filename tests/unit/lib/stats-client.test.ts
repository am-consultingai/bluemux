import { Worker } from 'worker_threads';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Answers with how many queries it has received; "crash" ends it without an answer.
const SOURCE = `
  const { parentPort } = require('worker_threads');
  let received = 0;
  parentPort.on('message', ({ id, args }) => {
    received++;
    if (args[0] === 'crash') process.exit(3);
    if (args[0] === 'fail') return parentPort.postMessage({ type: 'error', id, message: 'broken' });
    const answer = received;
    setTimeout(() => parentPort.postMessage({ type: 'result', id, result: answer }), 20);
  });
`;

const workers: Worker[] = [];

const load = async () => {
  vi.resetModules();
  delete (globalThis as { __ptStatsWorker?: unknown }).__ptStatsWorker;
  const client = await import('@/lib/stats/stats-client');
  client.registerStatsWorker(() => {
    const worker = new Worker(SOURCE, { eval: true });
    workers.push(worker);
    return worker;
  });
  return (date: string) => client.runStatsQuery('sessionsForDate', date) as Promise<unknown>;
};

beforeEach(() => {
  workers.length = 0;
});

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(workers.map((worker) => worker.terminate()));
});

describe('runStatsQuery', () => {
  it('shares the answer of a query that is already running', async () => {
    const query = await load();
    expect(await Promise.all([query('a'), query('a'), query('b')])).toEqual([1, 1, 2]);
    expect(await query('a')).toBe(3);
    expect(workers).toHaveLength(1);
  });

  it('passes on a failure and keeps the worker', async () => {
    const query = await load();
    await expect(query('fail')).rejects.toThrow('broken');
    expect(await query('a')).toBe(2);
  });

  it('rejects what was running when the worker dies, then starts a new one', async () => {
    const query = await load();
    const results = await Promise.allSettled([query('a'), query('crash')]);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    expect(await query('a')).toBe(1);
    expect(workers).toHaveLength(2);
  });

  it('stops the worker after five idle minutes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const query = await load();
    await query('a');
    const exited = new Promise((resolve) => workers[0].once('exit', resolve));
    vi.advanceTimersByTime(5 * 60_000);
    await exited;
    expect(await query('a')).toBe(1);
    expect(workers).toHaveLength(2);
  });

  it('fails clearly when no worker is registered', async () => {
    vi.resetModules();
    delete (globalThis as { __ptStatsWorker?: unknown }).__ptStatsWorker;
    const { runStatsQuery } = await import('@/lib/stats/stats-client');
    await expect(runStatsQuery('dailyCosts')).rejects.toThrow('not registered');
  });
});
