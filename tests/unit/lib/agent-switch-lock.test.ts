import { describe, expect, it } from 'vitest';
import useTabStore from '@/hooks/use-tab-store';
import { applyAgentCheckResult } from '@/lib/agent-check';
import { isAgentSwitchBlocked } from '@/lib/agent-switch-lock';

describe('isAgentSwitchBlocked', () => {
  const claudeInTerminal = { current: 'terminal', cliState: 'idle', runningProviderId: 'claude' } as const;

  it.each([
    ['Codex into a terminal in which Claude runs', { ...claudeInTerminal, target: 'codex-cli' }, true],
    ['the same, seen only by its process', { ...claudeInTerminal, cliState: 'inactive', agentProcess: true, target: 'codex-cli' }, true],
    ['Codex after Claude ended', { ...claudeInTerminal, cliState: 'inactive', target: 'codex-cli' }, false],
    ['Codex view of a Codex in a terminal', { ...claudeInTerminal, runningProviderId: 'codex', target: 'codex-cli' }, false],
    ['Codex into a plain terminal', { current: 'terminal', cliState: 'idle', target: 'codex-cli' }, false],
    ['terminal view of a running Codex', { current: 'codex-cli', cliState: 'busy', target: 'terminal' }, false],
  ] as const)('%s → %s', (_, input, expected) => {
    expect(isAgentSwitchBlocked(input)).toBe(expected);
  });
});

describe('applyAgentCheckResult', () => {
  it('keeps a Claude in a terminal tab running, with its session', () => {
    useTabStore.getState().initTab('t', { panelType: 'terminal', workspaceId: 'w' });
    expect(applyAgentCheckResult('t', { running: true, providerId: 'claude', sessionId: 's', checkedAt: 5 }).running).toBe(true);
    expect(useTabStore.getState().tabs.t).toMatchObject({ agentProcess: true, agentProviderId: 'claude', agentSessionId: 's' });
  });
});
