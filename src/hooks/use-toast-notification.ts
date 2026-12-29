import { useEffect } from 'react';
import Router from 'next/router';
import { toast } from 'sonner';
import { t } from '@/lib/i18n';
import useTabStore from '@/hooks/use-tab-store';
import useWorkspaceStore from '@/hooks/use-workspace-store';
import useConfigStore from '@/hooks/use-config-store';
import { getVisibleLayouts, navigateToTab, subscribeToVisibleLayouts } from '@/hooks/use-layout';
import { toAttentionState } from '@/lib/reported-status';
import { findPane } from '@/lib/layout-tree';

const truncate = (s: string, n: number): string =>
  s.length <= n ? s : s.slice(0, n).trimEnd() + '…';

/** On each side of a split screen, the tab that would get the keys. */
const getFocusedTabIds = (): string[] => {
  if (Router.router?.pathname !== '/') return [];
  return getVisibleLayouts().flatMap(({ layout }) => {
    const pane = layout.activePaneId ? findPane(layout.root, layout.activePaneId) : null;
    return pane?.activeTabId ? [pane.activeTabId] : [];
  });
};

const toastIdFor = (tabId: string) => `tab-complete:${tabId}`;

const useToastNotification = () => {
  useEffect(() => {
    const unsubTabs = useTabStore.subscribe((state, prev) => {
      const { toastOnCompleteEnabled, toastDuration } = useConfigStore.getState();
      if (!toastOnCompleteEnabled) return;
      if (typeof document === 'undefined' || document.hidden) return;

      let focusedTabIds: string[] | undefined;

      for (const [tabId, tab] of Object.entries(state.tabs)) {
        const prevTab = prev.tabs[tabId];
        if (!prevTab) continue;
        if (toAttentionState(prevTab) === toAttentionState(tab)) continue;
        if (tab.cliState !== 'ready-for-review') continue;
        focusedTabIds ??= getFocusedTabIds();
        if (focusedTabIds.includes(tabId)) continue;

        const wsName = useWorkspaceStore.getState().workspaces.find((w) => w.id === tab.workspaceId)?.name
          ?? tab.workspaceId;
        const body = tab.lastUserMessage ? truncate(tab.lastUserMessage, 120) : (tab.tabName || tabId);
        const workspaceId = tab.workspaceId;
        const title = `${t('notification', tab.asksUser ? 'toastQuestionTitle' : 'toastCompleteTitle')} · ${wsName}`;

        const show = tab.asksUser ? toast.info : toast.success;
        show(title, {
          id: toastIdFor(tabId),
          description: body,
          duration: toastDuration,
          classNames: {
            description: 'line-clamp-2',
          },
          action: {
            label: t('notification', 'openTab'),
            onClick: () => navigateToTab(workspaceId, tabId),
          },
        });
      }
    });

    let prevFocused = getFocusedTabIds();
    const syncFocus = () => {
      const next = getFocusedTabIds();
      for (const id of next) {
        if (!prevFocused.includes(id)) toast.dismiss(toastIdFor(id));
      }
      prevFocused = next;
    };
    const unsubLayout = subscribeToVisibleLayouts(syncFocus);
    Router.events.on('routeChangeComplete', syncFocus);

    return () => {
      unsubTabs();
      unsubLayout();
      Router.events.off('routeChangeComplete', syncFocus);
    };
  }, []);
};

export default useToastNotification;
