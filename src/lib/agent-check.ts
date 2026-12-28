import useTabStore from '@/hooks/use-tab-store';
import { isAgentProviderId } from '@/lib/agent-switch-lock';

export interface IAgentCheckResponse {
  running?: boolean;
  checkedAt?: number;
  sessionId?: unknown;
  resumable?: unknown;
  providerId?: unknown;
  providerDisplayName?: unknown;
}

export interface IAgentCheckOutcome {
  running: boolean;
  checkedAt: number;
}

export const isAgentSeen = (data: IAgentCheckResponse): boolean =>
  data.running === true && isAgentProviderId(data.providerId);

export const applyAgentCheckResult = (
  tabId: string,
  data: IAgentCheckResponse,
): IAgentCheckOutcome => {
  const checkedAt = typeof data.checkedAt === 'number' ? data.checkedAt : Date.now();
  if (data.running === true && isAgentProviderId(data.providerId)) {
    const detectedSessionId = typeof data.sessionId === 'string' && data.sessionId ? data.sessionId : undefined;
    useTabStore.getState().setDetectedAgent(tabId, {
      running: true,
      checkedAt,
      providerId: data.providerId,
      ...(detectedSessionId !== undefined ? { sessionId: detectedSessionId } : {}),
    });
    return { running: true, checkedAt };
  }

  useTabStore.getState().setDetectedAgent(tabId, { running: false, checkedAt });
  return { running: false, checkedAt };
};
