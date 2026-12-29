import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { getConfig } from '@/lib/config-store';
import { buildEditorFileUrl } from '@/lib/editor-file-url';
import { createLogger } from '@/lib/logger';
import { getDistro, hasDesktop, openFile } from '@/lib/open-file';
import { getStatusManager } from '@/lib/status-manager';
import { getSessionCwd, isMouseTaken } from '@/lib/tmux';

const log = createLogger('open-file');

const positionSchema = z.number().int().min(1).max(10_000_000).optional().catch(undefined);

const bodySchema = z.object({
  tabId: z.string(),
  path: z.string().max(1_000),
  isPlainClick: z.boolean().optional(),
  // Whatever else a program prints there, the file itself can be opened
  line: positionSchema,
  column: positionSchema,
});

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = bodySchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Invalid request' });

  const { tabId, path, line, column, isPlainClick } = body.data;
  const session = getStatusManager().getTmuxSession(tabId);
  const folder = session && hasDesktop() ? await getSessionCwd(session) : null;
  if (!folder) return res.status(404).json({ error: 'No terminal' });

  try {
    if (isPlainClick && await isMouseTaken(session!)) return res.status(200).json({ action: null });
    const { editorPreset } = await getConfig();
    const opened = await openFile(path, folder, editorPreset);
    if (!opened) return res.status(404).json({ error: 'File not found' });
    const editorUrl = opened.action === 'editor' && editorPreset
      ? buildEditorFileUrl(editorPreset, opened.file, { distro: await getDistro(), line, column })
      : null;
    return res.status(200).json({ action: opened.action, ...(editorUrl ? { editorUrl } : {}) });
  } catch (err) {
    log.warn(`could not open a file: ${err instanceof Error ? err.message : err}`);
    return res.status(500).json({ error: 'Could not open the file' });
  }
};

export default handler;
