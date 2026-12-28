import type { TPanelType } from '@/types/terminal';

/** Whether a tab shows an agent's status: agent panels always, terminal tabs while an agent runs in them. */
export const isAgentTab = (panelType: TPanelType | undefined, liveAgent: boolean | undefined): boolean =>
  panelType === 'claude-code'
  || panelType === 'codex-cli'
  || ((!panelType || panelType === 'terminal') && liveAgent === true);
