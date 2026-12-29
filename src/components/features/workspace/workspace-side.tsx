import { useCallback, useEffect, useRef, type MutableRefObject } from 'react';
import { useTranslations } from 'next-intl';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import Spinner from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import useLayout, { WorkspaceProvider, collectPanes, getVisibleLayouts } from '@/hooks/use-layout';
import useWorkspaceStore from '@/hooks/use-workspace-store';
import useTabMetadataStore, { type ITabMetadata } from '@/hooks/use-tab-metadata-store';
import { requestSync } from '@/hooks/use-agent-status';
import { useAutoDeleteEmptyWorkspace } from '@/hooks/use-auto-delete-empty-workspace';
import PaneLayout from '@/components/features/workspace/pane-layout';
import type { TSide } from '@/lib/workspace-sides';

interface IWorkspaceSideProps {
  workspaceId: string;
  side: TSide;
  isSplit: boolean;
  isInUse: boolean;
  equalizeRef: MutableRefObject<(() => void) | null>;
  onFetchError: (workspaceId: string) => void;
}

const SideContent = ({ workspaceId, side, isSplit, isInUse, equalizeRef, onFetchError }: IWorkspaceSideProps) => {
  const t = useTranslations('terminal');
  const name = useWorkspaceStore((s) => s.workspaces.find((w) => w.id === workspaceId)?.name ?? '');
  const { layout, isLoading, error, updateRatio, equalizeRatios, clearLayout, fetchLayout } = useLayout({ workspaceId, onFetchError });
  const ownEqualizeRef = useRef<(() => void) | null>(null);

  const isEmpty = !!layout && !isLoading && collectPanes(layout.root).every((p) => p.tabs.length === 0);
  useAutoDeleteEmptyWorkspace(workspaceId, isEmpty, clearLayout);

  useEffect(() => {
    if (isInUse) equalizeRef.current = () => ownEqualizeRef.current?.();
  }, [isInUse, equalizeRef]);

  const layoutUpdatedAt = layout?.updatedAt;
  const hydratedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!layout || !layoutUpdatedAt) return;
    if (hydratedRef.current === layoutUpdatedAt) return;
    hydratedRef.current = layoutUpdatedAt;
    const metadata: Record<string, ITabMetadata> = {};
    for (const pane of collectPanes(layout.root)) {
      for (const tab of pane.tabs) {
        if (tab.panelType === 'agent-sessions') continue;
        if (tab.title || tab.cwd) {
          metadata[tab.id] = { title: tab.title, cwd: tab.cwd };
        }
      }
    }
    useTabMetadataStore.getState().hydrate(metadata);
    requestSync();
  }, [layoutUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!layout) return;
    const shownTabIds = getVisibleLayouts().flatMap((visible) =>
      collectPanes(visible.layout.root).flatMap((pane) => pane.tabs.map((tab) => tab.id)));
    useTabMetadataStore.getState().retainOnly(new Set(shownTabIds));
  }, [layout]);

  const handleUse = useCallback(() => {
    const store = useWorkspaceStore.getState();
    if (store.activeWorkspaceId !== workspaceId) store.switchWorkspace(workspaceId);
  }, [workspaceId]);

  return (
    <div
      className="flex h-full w-full min-w-0 flex-col"
      data-workspace-side={side}
      onPointerDownCapture={handleUse}
      onFocusCapture={handleUse}
    >
      {isSplit && (
        <div
          className={cn(
            'flex h-7 shrink-0 items-center gap-2 border-b border-t-2 border-b-border pl-3 pr-1 text-xs',
            isInUse ? 'border-t-focus-indicator bg-accent text-foreground' : 'border-t-transparent text-muted-foreground',
          )}
        >
          <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
          <button
            type="button"
            className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
            aria-label={t('closeSide', { name })}
            title={t('closeSide', { name })}
            onClick={() => useWorkspaceStore.getState().closeWorkspaceSide(side)}
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
      <div className="relative min-h-0 flex-1">
        {!layout && isLoading && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background animate-delayed-fade-in">
            <Spinner className="h-4 w-4 text-muted-foreground" />
          </div>
        )}
        {error && !isLoading && (
          <div className="flex h-full flex-col items-center justify-center gap-3">
            <AlertTriangle className="h-5 w-5 text-ui-amber" />
            <span className="text-sm text-muted-foreground">{error}</span>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => fetchLayout()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('retryAction')}
            </Button>
          </div>
        )}
        {layout && !isLoading && !isEmpty && (
          <PaneLayout
            root={layout.root}
            onUpdateRatio={updateRatio}
            onEqualizeRatios={equalizeRatios}
            equalizeRef={ownEqualizeRef}
          />
        )}
      </div>
    </div>
  );
};

const WorkspaceSide = (props: IWorkspaceSideProps) => (
  <WorkspaceProvider value={props.workspaceId}>
    <SideContent {...props} />
  </WorkspaceProvider>
);

export default WorkspaceSide;
