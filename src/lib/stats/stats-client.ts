import type { Worker } from 'worker_threads';
import type { TStatsQueries } from './queries';
import { reportStatsWarning } from './warnings';

const IDLE_STOP_MS = 5 * 60_000;

export interface IStatsRequest {
  id: number;
  name: keyof TStatsQueries;
  args: unknown[];
}

export type TStatsReply =
  | { type: 'result'; id: number; result: unknown }
  | { type: 'error'; id: number; message: string }
  | { type: 'warning'; message: string; details: Record<string, unknown> };

interface IPendingQuery {
  resolve: (result: unknown) => void;
  reject: (err: Error) => void;
}

interface IRunningWorker {
  worker: Worker;
  pending: Map<number, IPendingQuery>;
}

interface IStatsWorkerState {
  createWorker: (() => Worker) | null;
  running: IRunningWorker | null;
  shared: Map<string, Promise<unknown>>;
  nextId: number;
  idleTimer: NodeJS.Timeout | null;
}

const g = globalThis as unknown as { __ptStatsWorker?: IStatsWorkerState };
if (!g.__ptStatsWorker) {
  g.__ptStatsWorker = { createWorker: null, running: null, shared: new Map(), nextId: 1, idleTimer: null };
}
const state = g.__ptStatsWorker;

/** Only the custom server knows where the worker file is; API routes are bundled elsewhere. */
export const registerStatsWorker = (createWorker: () => Worker): void => {
  state.createWorker = createWorker;
};

const startWorker = (): IRunningWorker => {
  if (!state.createWorker) throw new Error('stats worker is not registered');
  const worker = state.createWorker();
  const running: IRunningWorker = { worker, pending: new Map() };

  const fail = (err: Error): void => {
    if (state.running === running) state.running = null;
    for (const { reject } of running.pending.values()) reject(err);
    running.pending.clear();
  };

  worker.on('message', (message: TStatsReply) => {
    if (message.type === 'warning') {
      reportStatsWarning(message.message, message.details);
      return;
    }
    const query = running.pending.get(message.id);
    running.pending.delete(message.id);
    if (message.type === 'result') query?.resolve(message.result);
    else query?.reject(new Error(message.message));
  });
  worker.on('error', (err) => {
    reportStatsWarning('stats worker failed', { err: String(err) });
    fail(err instanceof Error ? err : new Error(String(err)));
  });
  worker.on('exit', (code) => fail(new Error(`stats worker exited with code ${code}`)));
  worker.unref();
  return running;
};

const stopWhenIdle = (): void => {
  if (state.idleTimer) clearTimeout(state.idleTimer);
  state.idleTimer = setTimeout(() => {
    const { running } = state;
    if (!running || running.pending.size > 0) return;
    state.running = null;
    void running.worker.terminate();
  }, IDLE_STOP_MS);
  state.idleTimer.unref();
};

const sendQuery = (name: keyof TStatsQueries, args: unknown[]): Promise<unknown> =>
  new Promise((resolve, reject) => {
    state.running ??= startWorker();
    const id = state.nextId++;
    state.running.pending.set(id, { resolve, reject });
    state.running.worker.postMessage({ id, name, args } satisfies IStatsRequest);
  });

/** Runs a statistics query in the worker thread, off the thread that relays the terminals. */
export const runStatsQuery = <K extends keyof TStatsQueries>(
  name: K,
  ...args: Parameters<TStatsQueries[K]>
): ReturnType<TStatsQueries[K]> => {
  const key = JSON.stringify([name, ...args]);
  let answer = state.shared.get(key);
  if (!answer) {
    answer = sendQuery(name, args).finally(() => {
      state.shared.delete(key);
      stopWhenIdle();
    });
    state.shared.set(key, answer);
  }
  return answer as ReturnType<TStatsQueries[K]>;
};
