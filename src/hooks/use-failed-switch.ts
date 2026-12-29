import { useCallback, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { getLayoutStore, subscribeToVisibleLayouts } from '@/hooks/use-layout';
import useWorkspaceStore from '@/hooks/use-workspace-store';

/** Goes back to the previous workspace if the chosen one can't be loaded. A later failure changes nothing. */
const useFailedSwitch = () => {
  const t = useTranslations('terminal');
  const lastSwitchRef = useRef<{ from: string; to: string } | null>(null);

  useEffect(() => subscribeToVisibleLayouts(() => {
    const lastSwitch = lastSwitchRef.current;
    if (lastSwitch && getLayoutStore(lastSwitch.to).getState().layout) lastSwitchRef.current = null;
  }), []);

  const rememberSwitch = useCallback((from: string | null, to: string) => {
    lastSwitchRef.current = from ? { from, to } : null;
  }, []);

  const handleFetchError = useCallback((workspaceId: string) => {
    const lastSwitch = lastSwitchRef.current;
    if (lastSwitch?.to !== workspaceId) return;
    lastSwitchRef.current = null;
    if (useWorkspaceStore.getState().replaceWorkspace(workspaceId, lastSwitch.from)) toast.error(t('cannotSwitch'));
  }, [t]);

  return { rememberSwitch, handleFetchError };
};

export default useFailedSwitch;
