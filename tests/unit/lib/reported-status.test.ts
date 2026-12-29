import fs from 'fs';
import path from 'path';
import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import type { ITabState } from '@/hooks/use-tab-store';
import { countReportedStatuses, getReportedStatus, getTabReportedStatus, listWorkspaceTabs } from '@/lib/reported-status';
import type { ITab } from '@/types/terminal';

describe('getReportedStatus', () => {
  it.each([
    ['codex-cli', false, 'needs-input', 'needs-input'],
    ['codex-cli', undefined, 'busy', 'busy'],
    ['terminal', true, 'ready-for-review', 'ready-for-review'],
    ['terminal', false, 'busy', null],
    ['codex-cli', false, 'idle', null],
    ['codex-cli', false, 'unknown', null],
    ['codex-cli', false, 'inactive', null],
    ['codex-cli', false, 'cancelled', null],
    ['diff', false, 'busy', null],
  ] as const)('%s (live agent: %s) that is %s → %s', (panelType, liveAgent, cliState, expected) => {
    expect(getReportedStatus({ panelType, liveAgent, cliState })).toBe(expected);
  });

  it('counts a finished turn with a question as needing the user', () => {
    const tab = { panelType: 'terminal', liveAgent: true, asksUser: true } as const;
    expect(getReportedStatus({ ...tab, cliState: 'ready-for-review' })).toBe('needs-input');
    expect(getReportedStatus({ ...tab, cliState: 'busy' })).toBe('busy');
    expect(getReportedStatus({ ...tab, cliState: 'idle' })).toBe(null);
  });
});

describe('countReportedStatuses', () => {
  it('counts each status and skips quiet tabs', () => {
    expect(countReportedStatuses(['busy', null, 'needs-input', 'busy'])).toEqual({ 'needs-input': 1, busy: 2, 'ready-for-review': 0 });
  });
});

describe('listWorkspaceTabs', () => {
  const state = (workspaceId: string, cliState: string) => ({ workspaceId, cliState, panelType: 'terminal', liveAgent: true }) as ITabState;
  const states = { a: state('w', 'busy'), closed: state('w', 'needs-input'), other: state('x', 'busy') };

  it('ignores tabs that are no longer in the layout', () => {
    const tabs = listWorkspaceTabs(states, 'w', [{ id: 'a' }, { id: 'new', panelType: 'diff' }] as ITab[]);
    expect(tabs.map(getTabReportedStatus)).toEqual(['busy', null]);
    expect(tabs.map(({ panelType }) => panelType)).toEqual(['terminal', 'diff']);
  });

  it('falls back to the known tabs of the workspace, in tab order', () => {
    expect(listWorkspaceTabs(states, 'w', undefined, ['closed', 'gone']).map(({ tabId }) => tabId)).toEqual(['closed', 'a']);
  });
});

describe('badge texts', () => {
  const root = path.join(__dirname, '../../../messages');

  it.each(fs.readdirSync(root))('%s has all badges in every number form', (locale) => {
    const messages = JSON.parse(fs.readFileSync(path.join(root, locale, 'terminal.json'), 'utf-8'));
    const t = createTranslator({ locale, messages, onError: (err) => { throw err; } });
    for (const key of ['badgeNeedsYou', 'badgeWorking', 'badgeFinished', 'badgeBackground']) {
      for (const count of [1, 2, 5, 21]) expect(t(key as never, { count } as never)).toContain(String(count));
    }
  });
});
