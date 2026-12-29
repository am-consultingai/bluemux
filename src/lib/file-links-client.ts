import { toast } from 'sonner';
import type { IFileLink } from '@/lib/terminal-file-links';
import { t } from '@/lib/i18n';
import type { IFileCheck, TOpenAction } from '@/types/open-file';

const REMEMBERED_MS = 10_000;

const known = new Map<string, { action: TOpenAction | null; until: number }>();

const tabsWithMouse = new Set<string>();

/** As of the last look. The server decides again when the user clicks. */
export const isMouseTakenIn = (tabId: string): boolean => tabsWithMouse.has(tabId);

const post = (url: string, body: object): Promise<Response> =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Files open on the computer that bluemux runs on, so elsewhere a link would seem to do nothing. */
export const isOnThisComputer = (): boolean => ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

export const checkFileLinks = async (tabId: string, paths: string[]): Promise<Map<string, TOpenAction>> => {
  const now = Date.now();
  for (const [key, { until }] of known) if (until < now) known.delete(key);

  const keyOf = (path: string) => `${tabId}\n${path}`;
  const unknown = paths.filter((path) => !known.has(keyOf(path)));
  if (unknown.length > 0) {
    const res = await post('/api/files/check', { tabId, paths: unknown });
    const { files: found, isMouseTaken } = res.ok
      ? await res.json() as { files: IFileCheck[]; isMouseTaken: boolean }
      : { files: [], isMouseTaken: true };
    if (isMouseTaken) tabsWithMouse.add(tabId);
    else tabsWithMouse.delete(tabId);
    const actions = new Map(found.map(({ path, action }) => [path, action]));
    for (const path of unknown) known.set(keyOf(path), { action: actions.get(path) ?? null, until: now + REMEMBERED_MS });
  }
  return new Map(paths.flatMap((path) => {
    const action = known.get(keyOf(path))?.action;
    return action ? [[path, action] as const] : [];
  }));
};

export const openFileLink = async (tabId: string, { path, line, column }: IFileLink, isPlainClick: boolean): Promise<void> => {
  const res = await post('/api/files/open', { tabId, path, line, column, isPlainClick }).catch(() => null);
  if (!res?.ok) {
    toast.error(t('terminal', 'fileOpenFailed'), { description: path });
    return;
  }
  const { action, editorUrl } = await res.json() as { action: TOpenAction | null; editorUrl?: string };
  if (action === 'blocked') toast.info(t('terminal', 'fileOpenBlocked'), { description: path });
  // The editor's own scheme: the page stays
  if (editorUrl) window.location.href = editorUrl;
};
