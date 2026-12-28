import path from 'path';
import { collectAllTabs, readLayoutFile, resolveLayoutFile } from '@/lib/layout-store';
import { listChildPids, readProcessArgs } from '@/lib/process-utils';
import { queryAllPanes, SAFE_SHELLS, type IPaneInfo } from '@/lib/tmux';

// zsh prompt helper that stays alive for as long as its shell
const PERMANENT_SHELL_HELPERS = new Set(['gitstatusd']);

const toProgramName = (args: string): string =>
  path.basename(args.split(/\s+/)[0]).replace(/^-/, '');

const isShellHelper = (name: string): boolean =>
  [...PERMANENT_SHELL_HELPERS].some((helper) => name.startsWith(helper));

const getPaneProcesses = async (pane: IPaneInfo): Promise<string[]> => {
  if (!SAFE_SHELLS.has(pane.command)) return [pane.command];
  const childArgs = await Promise.all((await listChildPids(pane.pid)).map((pid) => readProcessArgs(pid)));
  return childArgs
    .filter((args): args is string => !!args)
    .map(toProgramName)
    .filter((name) => !isShellHelper(name));
};

/** Throws when it can't tell, so that callers never mistake a failed check for an idle workspace. */
export const getRunningProcesses = async (workspaceId: string): Promise<string[]> => {
  const layout = await readLayoutFile(resolveLayoutFile(workspaceId));
  if (!layout) throw new Error(`Layout of ${workspaceId} is unreadable`);

  const panes = await queryAllPanes();
  const livePanes = collectAllTabs(layout.root)
    .map((tab) => panes.get(tab.sessionName))
    .filter((pane): pane is IPaneInfo => !!pane);
  const processes = await Promise.all(livePanes.map(getPaneProcesses));
  return [...new Set(processes.flat())];
};
