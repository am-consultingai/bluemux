import type { NextApiRequest, NextApiResponse } from 'next';
import { readSessionUsage } from '@/lib/providers/claude/session-usage';
import { getStatusManager } from '@/lib/status-manager';

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const transcript = getStatusManager().getTranscript(String(req.query.tabId));
  const usage = transcript ? await readSessionUsage(transcript) : null;
  return usage ? res.status(200).json(usage) : res.status(404).json({ error: 'No session in this tab' });
};

export default handler;
