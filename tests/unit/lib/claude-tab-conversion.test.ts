import { describe, expect, it } from 'vitest';
import { convertClaudeTabs, withoutClaudePanel } from '@/lib/claude-tab-conversion';
import type { ILayoutData, ITab } from '@/types/terminal';

// Saved layouts can hold fields and tab types that no longer exist
const tab = (extra: Record<string, unknown>) => ({ id: 't', sessionName: 's', name: '', order: 0, ...extra }) as ITab;
const convert = (...tabs: ITab[]) => {
  const layout = {
    root: { type: 'split', orientation: 'horizontal', ratio: 50, children: [
      { type: 'pane', id: 'a', tabs, activeTabId: null },
      { type: 'pane', id: 'b', tabs: [], activeTabId: null },
    ] },
    activePaneId: 'a',
    updatedAt: '',
  } as ILayoutData;
  convertClaudeTabs(layout);
  convertClaudeTabs(layout);
  return tabs;
};

describe('convertClaudeTabs', () => {
  it('keeps the conversation and folder of a saved Claude tab, from new and old fields', () => {
    const agentState = { providerId: 'claude', sessionId: 'new', jsonlPath: '/x', summary: 'y' };
    expect(convert(
      tab({ panelType: 'claude-code', cwd: '/w', agentState, claudeSessionId: 'old', terminalCollapsed: true }),
      tab({ panelType: 'claude-code', claudeSessionId: 'old', claudeSummary: 'z', cliState: 'idle' }),
      tab({ panelType: 'claude-code' }),
    )).toEqual([
      tab({ panelType: 'terminal', cwd: '/w', claudeResume: { sessionId: 'new', cwd: '/w' } }),
      tab({ panelType: 'terminal', cliState: 'idle', claudeResume: { sessionId: 'old', cwd: null } }),
      tab({ panelType: 'terminal' }),
    ]);
  });

  it('leaves other tabs alone, also with leftovers of an agent', () => {
    const others = [
      tab({ panelType: 'codex-cli', agentState: { providerId: 'codex', sessionId: 'c', jsonlPath: null, summary: null } }),
      tab({ panelType: 'terminal', claudeSessionId: 'left' }),
      tab({}),
    ];
    expect(convert(...structuredClone(others))).toEqual(others);
  });
});

describe('withoutClaudePanel', () => {
  it('replaces only the Claude panel', () => {
    expect(['claude-code', 'codex-cli', undefined].map(withoutClaudePanel)).toEqual(['terminal', 'codex-cli', undefined]);
  });
});
