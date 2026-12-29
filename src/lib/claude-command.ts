import { getConfig, getDangerouslySkipPermissions } from '@/lib/config-store';
import { HOOK_SETTINGS_PATH } from '@/lib/hook-settings';
import { getClaudePromptPath } from '@/lib/claude-prompt';
import { buildRemoteControlFlag, quoteForShell } from '@/lib/providers/claude/client';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isValidSessionId = (id: unknown): id is string =>
  typeof id === 'string' && UUID_RE.test(id);

export const buildClaudeFlags = async (workspaceId?: string, name?: string): Promise<string> => {
  const skipPerms = await getDangerouslySkipPermissions();
  const parts = [
    ...(name ? [`--name ${quoteForShell(name)}`] : []),
    ...((await getConfig()).claudeRemoteControl !== false ? [buildRemoteControlFlag(name)] : []),
    `--settings ${HOOK_SETTINGS_PATH}`,
  ];
  if (workspaceId) {
    parts.push(`--append-system-prompt-file ${getClaudePromptPath(workspaceId)}`);
  }
  if (skipPerms) parts.push('--dangerously-skip-permissions');
  return parts.join(' ');
};

export const buildResumeCommand = async (sessionId: string, workspaceId?: string, name?: string): Promise<string> => {
  if (!isValidSessionId(sessionId)) {
    throw new Error(`Invalid session ID format: ${sessionId}`);
  }
  return `claude --resume ${sessionId} ${await buildClaudeFlags(workspaceId, name)}`;
};
