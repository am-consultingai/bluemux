import { describe, expect, it } from 'vitest';
import { isAgentTab } from '@/lib/is-agent-tab';

describe('isAgentTab', () => {
  it.each([
    ['claude-code', false, true],
    ['codex-cli', undefined, true],
    ['terminal', true, true],
    [undefined, true, true],
    ['terminal', false, false],
    ['diff', true, false],
  ] as const)('%s with live agent %s → %s', (panelType, liveAgent, expected) => {
    expect(isAgentTab(panelType, liveAgent)).toBe(expected);
  });
});
