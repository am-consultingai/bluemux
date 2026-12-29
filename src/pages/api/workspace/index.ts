import type { NextApiRequest, NextApiResponse } from 'next';
import { getWorkspaces, createWorkspace } from '@/lib/workspace-store';
import { readLayoutFile, resolveLayoutFile, collectAllTabs } from '@/lib/layout-store';
import { getProviderByPanelType } from '@/lib/providers';
import { claudeProvider } from '@/lib/providers/claude';
import { getResumeProvider, saveResumeTarget } from '@/lib/resume-target';
import { checkAgentAvailability, toAgentAvailabilityError } from '@/lib/agent-availability';
import { isOneNameOn } from '@/lib/one-name';
import { toCommandName } from '@/lib/providers/claude/client';
import { resolveFolder } from '@/lib/folder-search';
import { sendKeys } from '@/lib/tmux';
import { getStatusManager } from '@/lib/status-manager';
import { createLogger } from '@/lib/logger';

const log = createLogger('workspace-api');

const SHELL_READY_DELAY_MS = 500;

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method === 'GET') {
    const data = await getWorkspaces();
    return res.status(200).json(data);
  }

  if (req.method === 'POST') {
    const { directory, name, resumeSessionId, panelType, startsClaude } = req.body ?? {};
    const provider = resumeSessionId ? getResumeProvider(panelType) : null;
    if (resumeSessionId) {
      if (!provider) {
        return res.status(400).json({ error: 'Unknown panel type for resume' });
      }
      if (!provider.isValidSessionId(resumeSessionId)) {
        return res.status(400).json({ error: 'Invalid session ID format' });
      }
    }
    const agent = provider ?? (startsClaude ? claudeProvider : null);
    if (agent) {
      const availability = await checkAgentAvailability(agent);
      if (!availability.ok) {
        return res.status(availability.status).json(toAgentAvailabilityError(availability));
      }
    }
    const resolvedDirectory = resolveFolder(typeof directory === 'string' ? directory : '');

    try {
      // A resumed conversation brings its own name
      const isTabNamedAlike = typeof name === 'string' && !resumeSessionId && await isOneNameOn();
      const workspace = await createWorkspace(resolvedDirectory, name, {
        ...(provider ? { panelType: provider.panelType ?? 'terminal' } : {}),
        isTabNamedAlike,
      });

      const layout = await readLayoutFile(resolveLayoutFile(workspace.id));
      const defaultTab = layout ? collectAllTabs(layout.root)[0] : null;

      if (resumeSessionId && provider && defaultTab) {
        await saveResumeTarget(defaultTab, provider, resumeSessionId);
      }

      if (defaultTab && defaultTab.panelType !== 'web-browser') {
        const tabProvider = getProviderByPanelType(defaultTab.panelType);
        getStatusManager().registerTab(defaultTab.id, {
          cliState: 'inactive',
          workspaceId: workspace.id,
          tabName: defaultTab.name,
          tmuxSession: defaultTab.sessionName,
          panelType: defaultTab.panelType,
          agentProviderId: tabProvider?.id ?? (defaultTab.claudeResume ? claudeProvider.id : undefined),
          agentSessionId: tabProvider?.readSessionId(defaultTab) ?? defaultTab.claudeResume?.sessionId ?? null,
          lastEvent: null,
          eventSeq: 0,
        });
      }

      if (agent && defaultTab) {
        setTimeout(async () => {
          try {
            const command = resumeSessionId
              ? await agent.buildResumeCommand(resumeSessionId, { workspaceId: workspace.id })
              : await agent.buildLaunchCommand({ workspaceId: workspace.id, name: isTabNamedAlike ? toCommandName(workspace.name) : undefined });
            await sendKeys(defaultTab.sessionName, command);
            getStatusManager().markAgentLaunch(defaultTab.id);
          } catch (err) {
            log.warn(`agent start failed: ${err instanceof Error ? err.message : err}`);
          }
        }, SHELL_READY_DELAY_MS);
      }

      return res.status(200).json(workspace);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      const isValidation = ['not exist', 'directory', 'registered'].some((k) => message.includes(k));
      return res.status(isValidation ? 400 : 500).json({ error: message });
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Method not allowed' });
};

export default handler;
