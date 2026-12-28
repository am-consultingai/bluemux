import path from 'path';
import { Worker } from 'worker_threads';
import { createLogger } from '@/lib/logger';
import { registerStatsWorker } from './stats-client';
import { setStatsWarningReporter } from './warnings';

const log = createLogger('stats');

const createWorker = (): Worker => {
  // Run by tsx, for `pnpm dev` and `pnpm start`. `--import tsx` doesn't resolve this file's imports in a worker.
  if (__filename.endsWith('.ts')) {
    const source = JSON.stringify(path.join(__dirname, 'stats-worker.ts'));
    return new Worker(`require('tsx/cjs/api').register(); require(${source});`, { eval: true });
  }
  // A worker can't be loaded from inside Electron's app.asar.
  const unpackedDir = process.env.__PMUX_APP_DIR_UNPACKED;
  return new Worker(path.join(unpackedDir ? path.join(unpackedDir, 'dist') : __dirname, 'stats-worker.js'));
};

export const initStatsWorker = (): void => {
  setStatsWarningReporter((message, details) => log.warn(details, message));
  registerStatsWorker(createWorker);
};
