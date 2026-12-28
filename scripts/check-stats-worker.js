/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs');
const path = require('path');
const { isBuiltin } = require('module');

// The stats worker is loaded as a single file (outside app.asar in Electron), where packages can't be
// resolved, so everything it uses must be bundled into it.
const worker = path.join(__dirname, '..', 'dist', 'stats-worker.js');
const required = [...fs.readFileSync(worker, 'utf-8').matchAll(/\brequire\(["']([^"']+)["']\)/g)].map((m) => m[1]);
const external = [...new Set(required)].filter((name) => !isBuiltin(name));

if (external.length > 0) {
  console.error(`[check-stats-worker] dist/stats-worker.js requires packages: ${external.join(', ')}`);
  process.exit(1);
}
