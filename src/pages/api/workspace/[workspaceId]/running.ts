import type { NextApiRequest, NextApiResponse } from 'next';
import { createLogger } from '@/lib/logger';
import { getRunningProcesses } from '@/lib/workspace-processes';

const log = createLogger('workspace-api');

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    return res.status(200).json({ processes: await getRunningProcesses(req.query.workspaceId as string) });
  } catch (err) {
    log.warn(`running check failed: ${err instanceof Error ? err.message : err}`);
    return res.status(500).json({ error: 'Failed to check running processes' });
  }
};

export default handler;
