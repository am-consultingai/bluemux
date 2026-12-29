import type { NextApiHandler, NextApiRequest, NextApiResponse } from 'next';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const created = vi.hoisted(() => ({ tabs: 0, installed: false, layoutOptions: undefined as unknown }));

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }) }));
vi.mock('@/lib/providers/claude/preflight', () => ({ runClaudePreflight: async () => ({ installed: created.installed, version: null, binaryPath: null, loggedIn: false }) }));
vi.mock('@/lib/cli-token', () => ({ verifyCliToken: () => true }));
vi.mock('@/lib/cli-utils', () => ({ resolveFirstPaneId: async () => 'pane' }));
vi.mock('@/lib/status-manager', () => ({ getStatusManager: () => ({}) }));
vi.mock('@/lib/layout-store', () => ({
  addTabToPane: async () => { created.tabs++; return null; },
  getLayout: async () => null,
  readLayoutFile: async () => null,
  resolveLayoutFile: () => '',
  collectAllTabs: () => [],
}));
vi.mock('@/lib/workspace-store', () => ({
  getActiveWorkspaceId: async () => 'ws',
  getWorkspaceById: async () => ({ id: 'ws', directories: ['/w'] }),
  getWorkspaces: async () => ({ workspaces: [] }),
  createWorkspace: async (_dir: string, _name: string, options: unknown) => { created.tabs++; created.layoutOptions = options; return { id: 'ws' }; },
}));

const post = async (handler: NextApiHandler, body: object, query: object = {}) => {
  let status = 0;
  let json: unknown;
  const res = {
    setHeader: () => res,
    status: (code: number) => { status = code; return res; },
    json: (value: unknown) => { json = value; return res; },
  };
  await handler({ method: 'POST', body, query, headers: {} } as NextApiRequest, res as unknown as NextApiResponse);
  return { status, json };
};
const resumeSessionId = '11111111-1111-4111-8111-111111111111';

beforeEach(() => { Object.assign(created, { tabs: 0, installed: false }); });

describe('without Claude installed', () => {
  it.each([
    ['a tab that resumes a conversation', '@/pages/api/layout/pane/[paneId]/tabs/index', { panelType: 'terminal', resumeSessionId }],
    ['a workspace that resumes a conversation', '@/pages/api/workspace/index', { directory: '/w', panelType: 'terminal', resumeSessionId }],
    ['a Claude tab from the command line', '@/pages/api/cli/tabs/index', { workspaceId: 'ws', panelType: 'claude-code' }],
  ])('%s is refused with the install offer', async (_, route, body) => {
    const { default: handler } = await import(/* @vite-ignore */ route) as { default: NextApiHandler };
    expect(await post(handler, body, { paneId: 'pane' })).toMatchObject({ status: 409, json: { error: 'agent-not-installed', providerId: 'claude' } });
    expect(created.tabs).toBe(0);
  });
});

it('resumes a conversation in a new workspace in a terminal tab', async () => {
  created.installed = true;
  const { default: handler } = await import('@/pages/api/workspace/index');
  expect(await post(handler, { directory: '/w', panelType: 'terminal', resumeSessionId })).toMatchObject({ status: 200 });
  expect(created.layoutOptions).toEqual({ panelType: 'terminal', isTabNamedAlike: false });
});
