import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { getConfig } from '@/lib/config-store';
import { checkFiles, hasDesktop } from '@/lib/open-file';
import { getStatusManager } from '@/lib/status-manager';
import { getSessionCwd, isMouseTaken } from '@/lib/tmux';

const bodySchema = z.object({
  tabId: z.string(),
  paths: z.array(z.string().max(1_000)).max(50),
});

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = bodySchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Invalid request' });

  const session = getStatusManager().getTmuxSession(body.data.tabId);
  const folder = session && hasDesktop() ? await getSessionCwd(session) : null;
  const files = folder ? await checkFiles(body.data.paths, folder, (await getConfig()).editorPreset) : [];
  const isTaken = files.length > 0 && await isMouseTaken(session!).catch(() => true);
  return res.status(200).json({ files, isMouseTaken: isTaken });
};

export default handler;
