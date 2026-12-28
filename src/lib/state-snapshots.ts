import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { collectAllTabs } from '@/lib/layout-tree';
import { createLogger } from '@/lib/logger';
import type { ILayoutData, IWorkspacesData, TLayoutNode } from '@/types/terminal';

const log = createLogger('snapshots');

const BASE_DIR = path.join(os.homedir(), '.bluemux');
const SNAPSHOTS_DIR = path.join(BASE_DIR, 'snapshots');
const TEMPORARY_PREFIX = '.tmp-';
const MAX_SNAPSHOTS = 10;
const STATE_FILE_RE = /^(?:workspaces\.json|workspaces\/[^/]+\/layout\.json)$/;

/** Path relative to ~/.bluemux → content */
type TStateFiles = Map<string, string>;

const readStateFiles = async (dir: string): Promise<TStateFiles> => {
  const names = ['workspaces.json'];
  const workspaceIds = await fs.readdir(path.join(dir, 'workspaces')).catch(() => [] as string[]);
  names.push(...workspaceIds.sort().map((id) => `workspaces/${id}/layout.json`));

  const files: TStateFiles = new Map();
  for (const name of names.filter((name) => STATE_FILE_RE.test(name))) {
    const content = await fs.readFile(path.join(dir, name), 'utf-8').catch(() => null);
    if (content !== null) files.set(name, content);
  }
  return files;
};

const describeNode = (node: TLayoutNode): unknown => {
  if (node.type === 'split') return [node.orientation, node.children.map(describeNode)];
  return node.tabs.map(({ id, name, panelType, cwd, claudeResume, agentState, webUrl }) =>
    [id, name, panelType, cwd, claudeResume?.sessionId, agentState?.sessionId, webUrl]);
};

/**
 * What would be missed if it were lost. Status, messages, and sizes change all the time; counting them would
 * let a few quick restarts push out the snapshot that is needed.
 */
const describeState = (files: TStateFiles): string =>
  JSON.stringify([...files].map(([name, content]) => {
    try {
      if (name !== 'workspaces.json') {
        const layout = JSON.parse(content) as ILayoutData;
        return [name, describeNode(layout.root), collectAllTabs(layout.root).length];
      }
      const { workspaces, groups } = JSON.parse(content) as IWorkspacesData;
      return [
        workspaces.map(({ id, name: title, directories, groupId }) => [id, title, directories, groupId]),
        groups?.map(({ id, name: title }) => [id, title]),
      ];
    } catch {
      return [name, content];
    }
  }));

const listSnapshots = async (): Promise<string[]> =>
  (await fs.readdir(SNAPSHOTS_DIR).catch(() => [] as string[]))
    .filter((name) => !name.startsWith(TEMPORARY_PREFIX))
    .sort();

const writeSnapshot = async (files: TStateFiles): Promise<void> => {
  const name = new Date().toISOString().replace(/[:.]/g, '-');
  const temporaryDir = path.join(SNAPSHOTS_DIR, `${TEMPORARY_PREFIX}${name}`);
  try {
    for (const [file, content] of files) {
      const target = path.join(temporaryDir, file);
      await fs.mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
      await fs.writeFile(target, content, { mode: 0o600 });
    }
    await fs.rename(temporaryDir, path.join(SNAPSHOTS_DIR, name));
  } catch (err) {
    await fs.rm(temporaryDir, { recursive: true, force: true }).catch(() => {});
    throw err;
  }
};

const removeOldSnapshots = async (): Promise<void> => {
  const names = await fs.readdir(SNAPSHOTS_DIR);
  const interrupted = names.filter((name) => name.startsWith(TEMPORARY_PREFIX));
  const old = (await listSnapshots()).slice(0, -MAX_SNAPSHOTS);
  for (const name of [...interrupted, ...old]) {
    await fs.rm(path.join(SNAPSHOTS_DIR, name), { recursive: true, force: true });
  }
};

/** Keeps the workspaces and tabs as the last run left them, before this run changes anything. */
export const takeStartSnapshot = async (): Promise<void> => {
  try {
    const files = await readStateFiles(BASE_DIR);
    if (!files.has('workspaces.json')) return;

    const newest = (await listSnapshots()).at(-1);
    if (newest && describeState(await readStateFiles(path.join(SNAPSHOTS_DIR, newest))) === describeState(files)) return;

    await writeSnapshot(files);
    await removeOldSnapshots();
  } catch (err) {
    log.warn({ err }, 'snapshot failed');
  }
};
