import type { NextApiRequest, NextApiResponse } from 'next';
import { abbreviateHome, searchFolders } from '@/lib/folder-search';
import { getRecentDirectories } from '@/lib/workspace-store';

/** With `path`, the folders that match it; without, the recent ones. */
const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { path } = req.query;
  if (typeof path === 'string') return res.status(200).json(await searchFolders(path));

  // Not checked here: one on a dead network drive would block the search for all others
  const recent = await getRecentDirectories();
  return res.status(200).json({ recent: recent.map(abbreviateHome) });
};

export default handler;
