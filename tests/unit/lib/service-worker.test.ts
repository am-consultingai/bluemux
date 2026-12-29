import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { describe, expect, it, vi } from 'vitest';

const SOURCE = fs.readFileSync(path.join(process.cwd(), 'public/sw.js'), 'utf-8');
const ORIGIN = 'http://localhost:28022';

interface IFakeWindow {
  id: string;
  /** Undefined: frozen in the background, and gives no answer */
  shows?: string[];
}

const click = async (windows: IFakeWindow[]) => {
  const clients = windows.map(({ id, shows }) => ({
    id,
    url: `${ORIGIN}/`,
    focus: vi.fn(),
    postMessage: vi.fn((message: { type: string; workspaceId: string }, ports?: MessagePort[]) => {
      if (message.type === 'shows-workspace' && shows) ports?.[0].postMessage(shows.includes(message.workspaceId));
    }),
  }));
  const listeners: Record<string, (event: unknown) => void> = {};
  const saved: string[] = [];
  const openWindow = vi.fn();
  vm.runInNewContext(SOURCE, {
    MessageChannel, Promise, JSON, Date, setTimeout,
    Response: class { constructor(body: string) { saved.push(body); } },
    caches: { open: async () => ({ put: async () => undefined }) },
    self: {
      location: { origin: ORIGIN },
      clients: { matchAll: async () => clients, openWindow },
      addEventListener: (name: string, listener: (event: unknown) => void) => { listeners[name] = listener; },
    },
  });
  let done: Promise<unknown> = Promise.resolve();
  listeners.notificationclick({
    notification: { close: () => undefined, data: { tabId: 'tab', workspaceId: 'ws-b' } },
    waitUntil: (promise: Promise<unknown>) => { done = promise; },
  });
  await done;
  return {
    focused: clients.filter((c) => c.focus.mock.calls.length > 0).map((c) => c.id),
    told: clients.filter((c) => c.postMessage.mock.calls.some(([m]) => m.type === 'notification-click')).map((c) => c.id),
    savedFor: JSON.parse(saved[0]).clientId,
    openWindow,
  };
};

describe('a click on a notification', () => {
  it.each([
    ['goes to the window that shows the workspace', [{ id: 'one', shows: ['ws-a'] }, { id: 'two', shows: ['ws-c', 'ws-b'] }], 'two'],
    ['goes to the window used last if none shows it', [{ id: 'one', shows: ['ws-a'] }, { id: 'two', shows: ['ws-c'] }], 'one'],
    ['does not wait for a frozen window', [{ id: 'one' }, { id: 'two', shows: ['ws-b'] }], 'two'],
  ])('%s', async (_name, windows, target) => {
    const result = await click(windows);
    expect(result).toMatchObject({ focused: [target], told: [target], savedFor: target });
  });

  it('opens a window if there is none, which takes the saved click', async () => {
    const result = await click([]);
    expect(result.openWindow).toHaveBeenCalledWith('/');
    expect(result.savedFor).toBeNull();
  });
});
