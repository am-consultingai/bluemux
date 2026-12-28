import { toast } from 'sonner';
import { t } from '@/lib/i18n';
import type { TPanelType } from '@/types/terminal';
import type { TCliState } from '@/types/timeline';

export type TAgentProviderId = 'claude' | 'codex';

const PROVIDER_BY_PANEL: Partial<Record<TPanelType, TAgentProviderId>> = {
  'claude-code': 'claude',
  'codex-cli': 'codex',
};

const PROVIDER_NAMES: Record<TAgentProviderId, string> = { claude: 'Claude', codex: 'Codex' };

export const isAgentProviderId = (value: unknown): value is TAgentProviderId =>
  value === 'claude' || value === 'codex';

export const getPanelProvider = (panelType: TPanelType | undefined): TAgentProviderId | undefined =>
  panelType && PROVIDER_BY_PANEL[panelType];

export const isAgentPanel = (
  panelType: TPanelType | undefined,
): panelType is Extract<TPanelType, 'claude-code' | 'codex-cli'> => !!getPanelProvider(panelType);

export const isAgentRunning = (cliState: TCliState | undefined): boolean =>
  cliState !== undefined && cliState !== 'inactive' && cliState !== 'unknown';

interface IAgentSwitchInput {
  current: TPanelType | undefined;
  target: TPanelType;
  cliState: TCliState | undefined;
  agentProcess?: boolean | null | undefined;
  /** The agent seen in a terminal tab. */
  runningProviderId?: string | undefined;
}

/** Another agent would be typed into the terminal in which this one runs. */
const getBlockingProvider = ({
  current,
  target,
  cliState,
  agentProcess,
  runningProviderId,
}: IAgentSwitchInput): TAgentProviderId | null => {
  const targetProvider = getPanelProvider(target);
  if (!current || current === target || !targetProvider) return null;
  if (agentProcess !== true && !isAgentRunning(cliState)) return null;
  const running = getPanelProvider(current) ?? runningProviderId;
  return isAgentProviderId(running) && running !== targetProvider ? running : null;
};

export const isAgentSwitchBlocked = (input: IAgentSwitchInput): boolean => getBlockingProvider(input) !== null;

export const tryAgentSwitch = (input: IAgentSwitchInput): boolean => {
  const blocking = getBlockingProvider(input);
  if (!blocking) return true;
  toast.error(t('terminal', 'switchAgentBlocked').replace('{name}', PROVIDER_NAMES[blocking]), {
    id: 'agent-switch-blocked',
    duration: 5000,
  });
  return false;
};
