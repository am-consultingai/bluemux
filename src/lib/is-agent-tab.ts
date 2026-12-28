import type { TPanelType } from '@/types/terminal';

/** Whether a tab shows an agent's status: Codex tabs always, terminal tabs while an agent runs in them. */
export const isAgentTab = (panelType: TPanelType | undefined, liveAgent: boolean | undefined): boolean =>
  panelType === 'codex-cli'
  || ((!panelType || panelType === 'terminal') && liveAgent === true);
