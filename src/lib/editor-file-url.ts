import type { TEditorPreset } from '@/lib/editor-url';

const SCHEMES: Partial<Record<TEditorPreset, string>> = {
  vscode: 'vscode',
  'vscode-insiders': 'vscode-insiders',
  cursor: 'cursor',
  windsurf: 'windsurf',
  zed: 'zed',
};

/** code-server and custom editors have an address for folders only, and Zed's can't name a WSL distribution. */
export const canOpenFiles = (editor: TEditorPreset | undefined, isWsl: boolean): boolean =>
  !!editor && editor in SCHEMES && !(isWsl && editor === 'zed');

export const buildEditorFileUrl = (
  editor: TEditorPreset,
  file: string,
  { distro, line, column }: { distro?: string | null; line?: number; column?: number } = {},
): string | null => {
  const scheme = SCHEMES[editor];
  if (!scheme || !file.startsWith('/')) return null;
  const encoded = file.split('/').map(encodeURIComponent).join('/');
  // Without a line, VS Code takes a remote path for a folder
  const row = line ?? (distro ? 1 : undefined);
  const position = row ? `:${row}${line && column ? `:${column}` : ''}` : '';
  if (editor === 'zed') return `zed://file${encoded}${position}`;
  const base = distro ? `vscode-remote/wsl+${encodeURIComponent(distro)}` : 'file';
  return `${scheme}://${base}${encoded}${position}`;
};
