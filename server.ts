import { randomBytes } from 'crypto';
if (!process.env.BLUEMUX_CLI) process.env.BLUEMUX_CLI = '1';
import './src/lib/pristine-env';
import { createServer, request as httpRequest } from 'http';
import type { IncomingMessage, ServerResponse } from 'http';
import { createConnection } from 'net';
import path from 'path';
import next from 'next';
import { WebSocketServer } from 'ws';
import { isSameOrigin, logRefusedOrigin } from './src/lib/request-origin';
import { verifySessionToken, SESSION_COOKIE, extractCookie, buildCookieHeader, signSessionToken, verifyRequestSession } from './src/lib/auth';
import {
  getLocalToken,
  getSignedInUrl,
  hasProxyHeader,
  isFromThisComputer,
  isLoginPage,
  isPageRequest,
  isPasswordless,
  LOCAL_HEADER,
  setLocalToken,
  setSignIn,
  SIGNED_IN_PARAM,
} from './src/lib/local-sign-in';
import { handleConnection, gracefulShutdown } from './src/lib/terminal-server';
import { handleInstallConnection, gracefulInstallShutdown } from './src/lib/install-server';
import { handleTimelineConnection, gracefulTimelineShutdown } from './src/lib/timeline-server';
import { handleSyncConnection, gracefulSyncShutdown } from './src/lib/sync-server';
import { handleStatusConnection, gracefulStatusShutdown } from './src/lib/status-server';
import { getStatusManager } from './src/lib/status-manager';
import { ensureHookSettings, removePortFile } from './src/lib/hook-settings';
import { enqueueSystemToast } from './src/lib/sync-server';
import { getCliToken } from './src/lib/cli-token';
import { acquireLock, releaseLock, registerLockCleanup, updateLockPort } from './src/lib/lock';
import { assertPortFree, listenOn, PortInUseError } from './src/lib/listen';
import { scanSessions, applyConfig } from './src/lib/tmux';
import { initWorkspaceStore, getWorkspaces, writeAllWorkspacePrompts } from './src/lib/workspace-store';
import { takeStartSnapshot } from './src/lib/state-snapshots';
import { autoResumeOnStartup } from './src/lib/auto-resume';
import { findLostTerminals, restoreAfterStart } from './src/lib/restore-sessions';
import { initAuthCredentials } from './src/lib/auth-credentials';
import { ConfigUnreadableError, initConfigStore, getConfig } from './src/lib/config-store';
import { listInterfaceIps, resolveBindPlan } from './src/lib/network-access';
import { getCurrentSpec, initAccessFilter, isRequestAllowed, setBoundHost } from './src/lib/access-filter';
import { initShellPath } from './src/lib/preflight';
import { cleanupExpiredUploads } from './src/lib/uploads-store';
import { cleanupOrphanSessionStats } from './src/lib/session-stats';
import { createLogger } from './src/lib/logger';
import { initStatsWorker } from './src/lib/stats/register-stats-worker';
import pkg from './package.json';

const log = createLogger('server');
const dev = process.env.NODE_ENV !== 'production';

/** A page of another site, or of another port on this computer, must not reach the terminals. */
const isFromOurPages = ({ headers }: IncomingMessage): boolean => {
  const originHeaders = { origin: headers.origin, host: headers.host, forwardedHost: headers['x-forwarded-host'] };
  if (isSameOrigin(originHeaders)) return true;
  logRefusedOrigin(originHeaders);
  return false;
};

let hasWarnedOfProxy = false;

/**
 * Marks requests from this computer for the inner server, and signs their pages in if no password is wanted here.
 * True if the request is answered.
 */
const trySignIn = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
  delete req.headers[LOCAL_HEADER];
  const { method, url, headers } = req;
  if (!isFromThisComputer({ remoteAddress: req.socket.remoteAddress, headers }, req.socket.localPort)) {
    if (isPasswordless() && !hasWarnedOfProxy && hasProxyHeader(headers)) {
      hasWarnedOfProxy = true;
      log.warn('A request came through a proxy, but no password is needed on this computer. Set a password if a tunnel or proxy leads to bluemux.');
    }
    return false;
  }
  headers[LOCAL_HEADER] = getLocalToken();

  if (!isPasswordless() || !isPageRequest(method, url, headers) || await verifyRequestSession(headers.cookie)) return false;
  const target = getSignedInUrl(url);
  if (!target) {
    if (isLoginPage(url)) return false;
    res.writeHead(302, { Location: `/login?${SIGNED_IN_PARAM}=1`, 'Cache-Control': 'no-store' });
    res.end();
    return true;
  }
  res.writeHead(302, {
    Location: target,
    'Set-Cookie': buildCookieHeader(await signSessionToken(), false),
    'Cache-Control': 'no-store',
  });
  res.end();
  return true;
};

const signInOnThisComputer = async (req: IncomingMessage, res: ServerResponse): Promise<boolean> => {
  try {
    return await trySignIn(req, res);
  } catch (err) {
    log.warn({ err }, 'signing in on this computer failed');
    res.writeHead(500).end();
    return true;
  }
};

const verifyWebSocketAuth = async (request: IncomingMessage): Promise<boolean> => {
  const value = extractCookie(request.headers.cookie ?? '', SESSION_COOKIE);
  if (!value) return false;
  return !!(await verifySessionToken(value));
};

const WS_PATHS = new Set(['/api/terminal', '/api/timeline', '/api/sync', '/api/status', '/api/install']);

const createWsServers = () => {
  const wss = new WebSocketServer({ noServer: true });
  wss.on('connection', handleConnection);

  const timelineWss = new WebSocketServer({ noServer: true });
  timelineWss.on('connection', handleTimelineConnection);

  const syncWss = new WebSocketServer({ noServer: true });
  syncWss.on('connection', handleSyncConnection);

  const statusWss = new WebSocketServer({ noServer: true });
  statusWss.on('connection', handleStatusConnection);

  const installWss = new WebSocketServer({ noServer: true });
  installWss.on('connection', handleInstallConnection);

  return { wss, timelineWss, syncWss, statusWss, installWss };
};

const handleWsUpgrade = (
  { wss, timelineWss, syncWss, statusWss, installWss }: ReturnType<typeof createWsServers>,
  request: IncomingMessage,
  socket: import('stream').Duplex,
  head: Buffer,
  port: number,
) => {
  const url = new URL(request.url ?? '', `http://localhost:${port}`);

  if (url.pathname === '/api/terminal') {
    const sessionId = url.searchParams.get('session');
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, sessionId);
    });
  } else if (url.pathname === '/api/timeline') {
    timelineWss.handleUpgrade(request, socket, head, (ws) => {
      timelineWss.emit('connection', ws, request);
    });
  } else if (url.pathname === '/api/sync') {
    syncWss.handleUpgrade(request, socket, head, (ws) => {
      syncWss.emit('connection', ws);
    });
  } else if (url.pathname === '/api/status') {
    statusWss.handleUpgrade(request, socket, head, (ws) => {
      statusWss.emit('connection', ws);
    });
  } else if (url.pathname === '/api/install') {
    installWss.handleUpgrade(request, socket, head, (ws) => {
      installWss.emit('connection', ws, request);
    });
  }
};

const NO_AUTH_WS_PATHS = new Set(['/api/install']);

const shutdownWs = async () => {
  gracefulTimelineShutdown();
  gracefulSyncShutdown();
  gracefulStatusShutdown();
  gracefulInstallShutdown();
  await gracefulShutdown();
};

// --- Production: HTTP proxy to Next.js standalone ---

const proxyRequest = (req: IncomingMessage, res: ServerResponse, internalPort: number) => {
  const proxyReq = httpRequest(
    {
      hostname: '127.0.0.1',
      port: internalPort,
      path: req.url,
      method: req.method,
      headers: req.headers,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode!, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );
  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502);
      res.end('Bad Gateway');
    }
  });
  req.pipe(proxyReq);
};

const proxyUpgrade = (req: IncomingMessage, socket: import('stream').Duplex, head: Buffer, internalPort: number) => {
  const proxySocket = createConnection({ host: '127.0.0.1', port: internalPort }, () => {
    const reqLine = `${req.method} ${req.url} HTTP/1.1\r\n`;
    const headers = Object.entries(req.headers)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
      .join('\r\n');
    proxySocket.write(reqLine + headers + '\r\n\r\n');
    if (head.length > 0) proxySocket.write(head);
    socket.pipe(proxySocket).pipe(socket);
  });
  proxySocket.on('error', () => socket.destroy());
  socket.on('error', () => proxySocket.destroy());
};

const getFreePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });

const waitForPort = (port: number, timeoutMs = 10_000): Promise<void> =>
  new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    const check = () => {
      if (Date.now() > deadline) {
        reject(new Error(`Standalone server failed to start on port ${port}`));
        return;
      }
      const sock = createConnection({ host: '127.0.0.1', port });
      sock.on('connect', () => {
        sock.destroy();
        resolve();
      });
      sock.on('error', () => setTimeout(check, 50));
    };
    check();
  });

// --- Start ---

interface IStartOptions {
  port?: number;
}

interface IStartResult {
  port: number;
  shutdown: () => Promise<void>;
}

const rejectRequest = (res: ServerResponse) => {
  res.writeHead(403, { 'Content-Type': 'text/plain' });
  res.end('Forbidden');
};

const rejectSocket = (socket: import('stream').Duplex) => {
  socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
  socket.destroy();
};

const startDev = async (port: number, appDir: string, bindHost: string): Promise<IStartResult> => {
  const app = next({ dev: true, dir: appDir });
  const handle = app.getRequestHandler();

  await app.prepare();

  const upgrade = app.getUpgradeHandler();
  const server = createServer(async (req, res) => {
    if (!isRequestAllowed(req.socket.remoteAddress)) {
      rejectRequest(res);
      return;
    }
    if (await signInOnThisComputer(req, res)) return;
    handle(req, res);
  });

  const wsServers = createWsServers();

  server.on('upgrade', async (request, socket, head) => {
    delete request.headers[LOCAL_HEADER];
    if (!isRequestAllowed(request.socket.remoteAddress)) {
      rejectSocket(socket);
      return;
    }
    const url = new URL(request.url ?? '', `http://localhost:${port}`);

    if (url.pathname.startsWith('/_next/')) {
      upgrade(request, socket, head);
      return;
    }

    if (!isFromOurPages(request)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    if (NO_AUTH_WS_PATHS.has(url.pathname)) {
      handleWsUpgrade(wsServers, request, socket, head, port);
      return;
    }

    const authenticated = await verifyWebSocketAuth(request);
    if (!authenticated) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    if (WS_PATHS.has(url.pathname)) {
      handleWsUpgrade(wsServers, request, socket, head, port);
    } else {
      upgrade(request, socket, head);
    }
  });

  const shutdown = async () => {
    releaseLock();
    await removePortFile();
    server.close();
    await shutdownWs();
  };

  const exitGracefully = async () => {
    await shutdown();
    process.exit(0);
  };
  process.on('SIGTERM', exitGracefully);
  process.on('SIGINT', exitGracefully);

  const actualPort = await listenOn(server, port, bindHost);
  return { port: actualPort, shutdown };
};

const startProd = async (port: number, appDir: string, bindHost: string): Promise<IStartResult> => {
  const internalPort = await getFreePort();

  const savedPort = process.env.PORT;
  process.env.PORT = String(internalPort);
  process.env.HOSTNAME = '127.0.0.1';

  const standaloneDir = process.env.__PMUX_APP_DIR_UNPACKED || appDir;
  const standalonePath = path.join(standaloneDir, '.next', 'standalone', 'server.js');
  require(standalonePath); // eslint-disable-line @typescript-eslint/no-require-imports

  process.env.PORT = savedPort;

  await waitForPort(internalPort);

  const server = createServer(async (req, res) => {
    if (!isRequestAllowed(req.socket.remoteAddress)) {
      rejectRequest(res);
      return;
    }
    if (await signInOnThisComputer(req, res)) return;
    proxyRequest(req, res, internalPort);
  });

  const wsServers = createWsServers();

  server.on('upgrade', async (request, socket, head) => {
    delete request.headers[LOCAL_HEADER];
    if (!isRequestAllowed(request.socket.remoteAddress)) {
      rejectSocket(socket);
      return;
    }
    const url = new URL(request.url ?? '', `http://localhost:${port}`);

    if (!isFromOurPages(request)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    if (NO_AUTH_WS_PATHS.has(url.pathname)) {
      handleWsUpgrade(wsServers, request, socket, head, port);
      return;
    }

    const authenticated = await verifyWebSocketAuth(request);
    if (!authenticated) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    if (WS_PATHS.has(url.pathname)) {
      handleWsUpgrade(wsServers, request, socket, head, port);
    } else {
      proxyUpgrade(request, socket, head, internalPort);
    }
  });

  const shutdown = async () => {
    releaseLock();
    await removePortFile();
    server.close();
    await shutdownWs();
  };

  const exitGracefully = async () => {
    await shutdown();
    process.exit(0);
  };
  process.on('SIGTERM', exitGracefully);
  process.on('SIGINT', exitGracefully);

  const actualPort = await listenOn(server, port, bindHost);
  return { port: actualPort, shutdown };
};

export const DEFAULT_PORT = 28022;



export const start = async (opts?: IStartOptions): Promise<IStartResult> => {
  const port = opts?.port ?? parseInt(process.env.PORT || String(DEFAULT_PORT), 10);
  const appDir = process.env.__PMUX_APP_DIR || process.cwd();

  await acquireLock(port);
  registerLockCleanup();
  initStatsWorker();

  await Promise.all([initConfigStore(), initShellPath()]);

  const envHost = process.env.HOST?.trim();
  const configData = await getConfig();
  initAccessFilter(envHost, configData.networkAccess);
  const accessSpec = getCurrentSpec();
  const bindPlan = resolveBindPlan(accessSpec);
  setBoundHost(bindPlan.host);

  await assertPortFree(port, bindPlan.host);

  const credentials = await initAuthCredentials();
  setSignIn(configData.signIn);
  setLocalToken(randomBytes(32).toString('hex'));
  if (credentials) {
    if (credentials.password) process.env.AUTH_PASSWORD = credentials.password;
    process.env.NEXTAUTH_SECRET = credentials.secret;
  }

  await scanSessions();
  await applyConfig();
  await takeStartSnapshot();
  await initWorkspaceStore();
  await autoResumeOnStartup();
  await findLostTerminals();
  await getStatusManager().init();
  await restoreAfterStart();

  const result = dev
    ? await startDev(port, appDir, bindPlan.host)
    : await startProd(port, appDir, bindPlan.host);

  updateLockPort(result.port);
  process.env.PORT = String(result.port);

  const hookResult = await ensureHookSettings(result.port);
  if (hookResult.codexHookInstallFailed) {
    enqueueSystemToast({
      type: 'system-toast',
      key: 'codexHookInstallFailed',
      variant: 'warning',
      message: 'Codex hook 설치 실패. codex 상태가 정확하지 않을 수 있습니다.',
      durationMs: 8000,
    });
  }
  getCliToken();
  const { workspaces } = await getWorkspaces();
  await writeAllWorkspacePrompts(workspaces);

  cleanupExpiredUploads()
    .then((r) => {
      if (r.deleted > 0) log.info(`uploads cleanup: removed ${r.deleted} files (${r.freedBytes} bytes)`);
    })
    .catch((err) => log.warn(`uploads cleanup failed: ${err instanceof Error ? err.message : err}`));

  cleanupOrphanSessionStats().catch((err) =>
    log.warn(`session-stats cleanup failed: ${err instanceof Error ? err.message : err}`),
  );

  const mode = dev ? 'development' : process.env.NODE_ENV;
  const urls = listInterfaceIps(accessSpec, result.port);
  console.log('');
  console.log(`  \x1b[1m\x1b[35m⚡ bluemux\x1b[0m  \x1b[2mv${pkg.version}\x1b[0m`);
  console.log(`  \x1b[2m➜\x1b[0m  Available on:`);
  for (const url of urls) {
    console.log(`       \x1b[36m${url}\x1b[0m`);
  }
  if (envHost) {
    console.log(`  \x1b[2m➜\x1b[0m  Access: \x1b[33mHOST=${envHost}\x1b[0m`);
  }
  console.log(`  \x1b[2m➜\x1b[0m  Mode:   \x1b[33m${mode}\x1b[0m`);
  const authStatus = !credentials
    ? `\x1b[33mwaiting for onboarding\x1b[0m \x1b[2m(${urls[0]}/login)\x1b[0m`
    : credentials.init
      ? `\x1b[33minit password\x1b[0m \x1b[2m(onboarding required)\x1b[0m`
      : `\x1b[32mconfigured\x1b[0m`;
  console.log(`  \x1b[2m➜\x1b[0m  Auth:   ${authStatus}`);
  console.log('');

  return result;
};

if (!process.env.__PMUX_ELECTRON) {
  start().catch((err) => {
    if (err instanceof ConfigUnreadableError) {
      console.error(`\x1b[31m${err.message}\x1b[0m`);
    } else if (err instanceof PortInUseError) {
      console.error(`\x1b[31m${err.message}\x1b[0m`);
      console.error(`Stop the program using it, or choose another port: PORT=${err.port + 1} bluemux`);
    } else {
      console.error(err);
    }
    process.exit(1);
  });
}
