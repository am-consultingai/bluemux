import { useEffect, useRef, useState } from 'react';
import useRestoreStore from '@/hooks/use-restore-store';
import type { IRestorableConversation } from '@/types/restore';
import type { ITab } from '@/types/terminal';

const RECHECK_INTERVAL_MS = 5_000;

/**
 * For a tab whose terminal is gone: returns the conversation that can be restored in it, or else starts a new
 * terminal, unless the user is asked about the command that ran there.
 */
const useMissingTerminal = (
  tab: ITab | undefined,
  restart: (tabId: string) => void,
): IRestorableConversation | undefined => {
  const tabId = tab?.id;
  const hasCommand = !!tab?.lastCommand;
  const [checkedTabId, setCheckedTabId] = useState<string | null>(null);
  const item = useRestoreStore((s) => (tabId ? s.items.find((i) => i.tabId === tabId) : undefined));
  const offeredTabIdRef = useRef<string | null>(null);
  const restartedTabsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!tabId) return;
    let isCurrent = true;
    useRestoreStore.getState().fetch().then(() => {
      if (isCurrent) setCheckedTabId(tabId);
    });
    return () => {
      isCurrent = false;
      setCheckedTabId(null);
    };
  }, [tabId]);

  useEffect(() => {
    if (!tabId || checkedTabId !== tabId) return;
    if (item) {
      offeredTabIdRef.current = tabId;
      return;
    }
    const wasRestored = offeredTabIdRef.current === tabId;
    offeredTabIdRef.current = null;
    if (!wasRestored && (hasCommand || restartedTabsRef.current.has(tabId))) return;
    restartedTabsRef.current.add(tabId);
    restart(tabId);
  }, [tabId, checkedTabId, item, hasCommand, restart]);

  const isBlocked = !!item?.blockedBy;
  useEffect(() => {
    if (!isBlocked) return;
    const timer = setInterval(() => useRestoreStore.getState().fetch(), RECHECK_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isBlocked]);

  return checkedTabId === tabId ? item : undefined;
};

export default useMissingTerminal;
