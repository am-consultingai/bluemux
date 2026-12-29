self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  const title = data.title || 'Task Complete';
  const options = {
    body: data.body || '',
    icon: '/android-chrome-192x192.png',
    badge: '/favicon-32x32.png',
    tag: data.claudeSessionId ? `session:${data.providerId || 'claude'}:${data.claudeSessionId}` : undefined,
    renotify: !!data.claudeSessionId,
    data: {
      tabId: data.tabId,
      workspaceId: data.workspaceId,
      providerId: data.providerId || 'claude',
      claudeSessionId: data.claudeSessionId || null,
      workspaceName: data.workspaceName || '',
      workspaceDir: data.workspaceDir || null,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'clear-notifications') {
    event.waitUntil(
      self.registration.getNotifications().then((notifications) => {
        notifications.forEach((n) => n.close());
      })
    );
  }
});

const PUSH_NAV_CACHE = 'push-nav';
const PUSH_NAV_KEY = '/_push-pending';
const ANSWER_TIMEOUT_MS = 300;

self.addEventListener('message', (event) => {
  if (event.data?.type === 'which-client') event.ports[0]?.postMessage(event.source?.id ?? null);
});

/** A window in the background may be frozen, and then doesn't answer. */
const showsWorkspace = (client, workspaceId) => new Promise((resolve) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = (event) => resolve(event.data === true);
  setTimeout(() => resolve(false), ANSWER_TIMEOUT_MS);
  client.postMessage({ type: 'shows-workspace', workspaceId }, [port2]);
});

/** The window that shows the workspace, otherwise the one used last: matchAll lists that one first. */
const pickClient = async (workspaceId) => {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const own = clients.filter((client) => client.url.startsWith(self.location.origin));
  const shows = await Promise.all(own.map((client) => showsWorkspace(client, workspaceId)));
  return own[shows.indexOf(true)] ?? own[0] ?? null;
};

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { tabId, workspaceId, providerId, claudeSessionId, workspaceName, workspaceDir } = event.notification.data || {};
  const navData = { tabId, workspaceId, providerId, claudeSessionId, workspaceName, workspaceDir };

  event.waitUntil((async () => {
    const client = await pickClient(workspaceId);
    const cache = await caches.open(PUSH_NAV_CACHE);
    await cache.put(PUSH_NAV_KEY, new Response(JSON.stringify({ ...navData, clientId: client?.id ?? null, savedAt: Date.now() })));
    if (!client) return self.clients.openWindow('/');
    client.postMessage({ type: 'notification-click', ...navData });
    return client.focus();
  })());
});
