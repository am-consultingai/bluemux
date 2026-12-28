import { parentPort } from 'worker_threads';
import { statsQueries } from './queries';
import type { IStatsRequest, TStatsReply } from './stats-client';
import { setStatsWarningReporter } from './warnings';

const reply = (message: TStatsReply): void => parentPort?.postMessage(message);

setStatsWarningReporter((message, details) => reply({ type: 'warning', message, details }));

parentPort?.on('message', async ({ id, name, args }: IStatsRequest) => {
  try {
    const query = statsQueries[name] as (...queryArgs: unknown[]) => Promise<unknown>;
    reply({ type: 'result', id, result: await query(...args) });
  } catch (err) {
    reply({ type: 'error', id, message: err instanceof Error ? err.message : String(err) });
  }
});
