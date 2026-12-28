import type { NextApiRequest, NextApiResponse } from 'next';
import { runStatsQuery } from '@/lib/stats/stats-client';
import { readAllCachedReports } from '@/lib/stats/daily-report-builder';
import type { IDailyReportListResponse, IDailyReportListItem } from '@/types/stats';

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method-not-allowed' });
  }

  const offset = Math.max(0, Number(req.query.offset) || 0);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  const [dailyCosts, reportCache] = await Promise.all([
    runStatsQuery('dailyCosts'),
    readAllCachedReports(),
  ]);

  const allDays: IDailyReportListItem[] = dailyCosts
    .filter((d) => d.sessionCount > 0)
    .map((d) => ({ ...d, report: reportCache[d.date] ?? null }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const paged = allDays.slice(offset, offset + limit);

  const result: IDailyReportListResponse = {
    days: paged,
    total: allDays.length,
    offset,
    limit,
  };

  return res.status(200).json(result);
};

export default handler;
