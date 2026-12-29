// Hook settings path mirrors HOOK_SETTINGS_PATH (lib/hook-settings.ts) and
// the workspace prompt path mirrors getClaudePromptPath (lib/claude-prompt.ts).
// Kept literal here because this module runs in the browser and cannot import
// node-only modules. Update both sides together if those paths move.

interface IBuildClaudeLaunchCommandOptions {
  workspaceId?: string | null;
  dangerouslySkipPermissions?: boolean;
  resumeSessionId?: string | null;
  name?: string;
  hasRemoteControl?: boolean;
}

/** One line, and no longer than Claude's own names. */
export const toCommandName = (name: string): string => name.replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, 100);

/** A backslash stands outside the quotes, because fish takes it for an escape inside them. */
export const quoteForShell = (text: string): string => `'${text.replace(/['\\]/g, "'\\$&'")}'`;

/** Without the name, the Claude app would list the session under one it makes up. */
export const buildRemoteControlFlag = (name?: string): string => `--remote-control${name ? ` ${quoteForShell(name)}` : ''}`;

export const buildClaudeLaunchCommand = ({
  workspaceId,
  dangerouslySkipPermissions,
  resumeSessionId,
  name,
  hasRemoteControl,
}: IBuildClaudeLaunchCommandOptions): string => {
  const parts: string[] = [];
  if (resumeSessionId) parts.push(`--resume ${resumeSessionId}`);
  if (name) parts.push(`--name ${quoteForShell(name)}`);
  if (hasRemoteControl) parts.push(buildRemoteControlFlag(name));
  parts.push('--settings ~/.bluemux/hooks.json');
  if (workspaceId) {
    parts.push(`--append-system-prompt-file ~/.bluemux/workspaces/${workspaceId}/claude-prompt.md`);
  }
  if (dangerouslySkipPermissions) parts.push('--dangerously-skip-permissions');
  return `claude ${parts.join(' ')}`;
};
