import type { NextApiRequest, NextApiResponse } from 'next';
import { runStatsQuery } from '@/lib/stats/stats-client';
import { parsePeriod } from '@/lib/stats/period-filter';
import { getCached, setCached } from '@/lib/stats/cache';
import type { IOverviewResponse } from '@/types/stats';

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method-not-allowed' });
  }

  const period = parsePeriod(req.query.period as string | undefined);
  const cacheKey = `stats:overview:${period}`;

  const cached = getCached<IOverviewResponse>(cacheKey);
  if (cached) return res.status(200).json(cached);

  const response = await runStatsQuery('overview', period);

  setCached(cacheKey, response);
  return res.status(200).json(response);
};

export default handler;
