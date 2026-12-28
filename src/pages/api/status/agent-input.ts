import type { NextApiRequest, NextApiResponse } from 'next';
import { getStatusManager } from '@/lib/status-manager';

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { tabId, text } = (req.body ?? {}) as { tabId?: unknown; text?: unknown };
  if (typeof tabId !== 'string' || typeof text !== 'string' || !text) {
    return res.status(400).json({ error: 'tabId and text are required' });
  }

  const isGiven = await getStatusManager().giveInput(tabId, text);
  return isGiven ? res.status(204).end() : res.status(409).json({ error: 'not-ready-for-input' });
};

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

export default handler;
