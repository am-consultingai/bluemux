// Hook settings path mirrors HOOK_SETTINGS_PATH (lib/hook-settings.ts) and
// the workspace prompt path mirrors getClaudePromptPath (lib/claude-prompt.ts).
// Kept literal here because this module runs in the browser and cannot import
// node-only modules. Update both sides together if those paths move.

interface IBuildClaudeLaunchCommandOptions {
  workspaceId?: string | null;
  dangerouslySkipPermissions?: boolean;
  resumeSessionId?: string | null;
  name?: string;
}

/** A backslash stands outside the quotes, because fish takes it for an escape inside them. */
export const quoteForShell = (text: string): string => `'${text.replace(/['\\]/g, "'\\$&'")}'`;

export const buildClaudeLaunchCommand = ({
  workspaceId,
  dangerouslySkipPermissions,
  resumeSessionId,
  name,
}: IBuildClaudeLaunchCommandOptions): string => {
  const parts: string[] = [];
  if (resumeSessionId) parts.push(`--resume ${resumeSessionId}`);
  if (name) parts.push(`--name ${quoteForShell(name)}`);
  parts.push('--settings ~/.bluemux/hooks.json');
  if (workspaceId) {
    parts.push(`--append-system-prompt-file ~/.bluemux/workspaces/${workspaceId}/claude-prompt.md`);
  }
  if (dangerouslySkipPermissions) parts.push('--dangerously-skip-permissions');
  return `claude ${parts.join(' ')}`;
};
