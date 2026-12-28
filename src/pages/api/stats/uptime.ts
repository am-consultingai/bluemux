import type { NextApiRequest, NextApiResponse } from 'next';
import { runStatsQuery } from '@/lib/stats/stats-client';
import { getCached, setCached } from '@/lib/stats/cache';
import type { IUptimeResponse } from '@/types/stats';

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method-not-allowed' });
  }

  const cacheKey = 'stats:uptime:7d';

  const cached = getCached<IUptimeResponse>(cacheKey);
  if (cached) return res.status(200).json(cached);

  const response = await runStatsQuery('uptime');

  setCached(cacheKey, response);
  return res.status(200).json(response);
};

export default handler;
