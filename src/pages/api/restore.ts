import type { NextApiRequest, NextApiResponse } from 'next';
import { z } from 'zod';
import { checkAgentAvailability, toAgentAvailabilityError } from '@/lib/agent-availability';
import { claudeProvider } from '@/lib/providers/claude';
import { forgetTabs, getRestoreState, restoreTabs, setAnswered } from '@/lib/restore-sessions';

const bodySchema = z.object({
  action: z.enum(['restore', 'forget', 'later']),
  tabIds: z.array(z.string()).default([]),
});

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method === 'GET') return res.status(200).json(await getRestoreState());

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = bodySchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'action must be one of: restore, forget, later.' });

  const { action, tabIds } = body.data;
  if (action === 'restore') {
    const availability = await checkAgentAvailability(claudeProvider);
    if (!availability.ok) return res.status(availability.status).json(toAgentAvailabilityError(availability));
    // Before the tabs change, or other pages would show the question again for a moment
    setAnswered(true);
    restoreTabs(tabIds);
  } else {
    if (action === 'forget') await forgetTabs(tabIds);
    setAnswered(true);
  }
  return res.status(200).json({ ok: true });
};

export default handler;
