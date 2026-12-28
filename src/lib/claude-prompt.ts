import fs from 'fs/promises';
import path from 'path';
import { resolveLayoutDir } from '@/lib/layout-store';
import type { IWorkspace } from '@/types/terminal';

export const getClaudePromptPath = (workspaceId: string): string =>
  path.join(resolveLayoutDir(workspaceId), 'claude-prompt.md');

const buildBody = (ws: IWorkspace): string => {
  return `# bluemux context

You are running inside a bluemux workspace tab.

- **Workspace ID**: \`${ws.id}\`

Use \`bluemux workspaces\` if you need the workspace name or directories.

## bluemux CLI

The \`bluemux\` CLI lets you inspect and control other tabs in this workspace.
It reads port and token from \`~/.bluemux/{port,cli-token}\` automatically,
so no environment setup is needed.

### Commands

\`\`\`bash
bluemux workspaces                                # list all workspaces
bluemux tab list -w ${ws.id}                        # list tabs in this workspace
bluemux tab create -w ${ws.id} [-n NAME] [-t TYPE]  # create a tab (type: terminal | claude-code | codex-cli | agent-sessions | web-browser | diff)
bluemux tab send -w ${ws.id} TAB_ID CONTENT...      # send input to a tab
bluemux tab status -w ${ws.id} TAB_ID               # tab status
bluemux tab result -w ${ws.id} TAB_ID               # capture current pane content
bluemux tab close -w ${ws.id} TAB_ID                # close a tab
\`\`\`

For the full HTTP API reference (including endpoint paths and payloads),
run:

\`\`\`bash
bluemux api-guide
\`\`\`

### When to use

- Delegate work to another tab when a task benefits from isolation
  (long-running builds, different project context, parallel exploration).
- Poll \`status\` and read \`result\` to verify delegated work.
- Prefer small, scoped tabs over cramming everything into one session.

### Tab type notes

- **\`web-browser\` tabs**: Electron webviews, not tmux. The \`alive\` field in
  \`tab list\` / \`tab status\` is always \`false\` for these — that is the normal
  value, not a sign the tab is dead. Do not gate actions on \`alive\`. Use the
  browser-specific HTTP endpoints (\`/browser/url\`, \`/browser/screenshot\`, …;
  see \`bluemux api-guide\`) directly.
- **\`-t claude-code\`** opens a \`terminal\` tab and starts Claude in it.
- **\`terminal\` / \`codex-cli\` tabs**: run inside tmux, so \`alive\` is a valid
  liveness signal.
`;
};

export const writeClaudePromptFile = async (ws: IWorkspace): Promise<void> => {
  const filePath = getClaudePromptPath(ws.id);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const body = buildBody(ws);
  try {
    const existing = await fs.readFile(filePath, 'utf-8');
    if (existing === body) return;
  } catch {
    // missing — write below
  }
  await fs.writeFile(filePath, body, 'utf-8');
};
