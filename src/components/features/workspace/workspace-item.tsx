import { useCallback, useEffect, memo } from 'react';
import { AppWindow, PanelLeft, PanelRight, Pencil, Trash2, FolderPlus, FolderMinus, Folder, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import type { ITab, IWorkspace } from '@/types/terminal';
import useTabStore, { selectWorkspacePortsLabel } from '@/hooks/use-tab-store';
import useWorkspaceStore from '@/hooks/use-workspace-store';
import Spinner from '@/components/ui/spinner';
import useInlineEdit from '@/hooks/use-inline-edit';
import { openInNewWindow } from '@/lib/new-window';
import { getSideOf, isSplit, type TSide } from '@/lib/workspace-sides';
import { WorkspaceContextSize } from '@/components/features/workspace/context-size';
import WorkspaceStatusIndicator from '@/components/features/workspace/workspace-status-indicator';

interface IWorkspaceItemProps {
  workspace: IWorkspace;
  isActive: boolean;
  /** On the other side of a split screen */
  isShown: boolean;
  isDeleting: boolean;
  isCheckingClose: boolean;
  shortcutLabel?: string;
  showShortcut: boolean;
  tabs?: ITab[];
  onSelect: (workspaceId: string) => void;
  onRename: (workspaceId: string, name: string) => void;
  onDelete: (workspaceId: string) => void;
  onClose: (workspaceId: string) => void;
}

const WorkspaceItem = ({
  workspace,
  isActive,
  isShown,
  isDeleting,
  isCheckingClose,
  shortcutLabel,
  showShortcut,
  tabs,
  onSelect,
  onRename,
  onDelete,
  onClose,
}: IWorkspaceItemProps) => {
  const t = useTranslations('terminal');
  const tc = useTranslations('common');
  const ts = useTranslations('sidebar');
  const groups = useWorkspaceStore((s) => s.groups);
  const hasSplit = useWorkspaceStore((s) => isSplit(s.sides));
  const side = useWorkspaceStore((s) => getSideOf(s.sides, workspace.id));
  const isOnlyWorkspace = useWorkspaceStore((s) => s.workspaces.length < 2);

  const { isEditing, draft, setDraft, inputRef, startEditing, commit, handleKeyDown } =
    useInlineEdit({
      value: workspace.name,
      onCommit: (next) => onRename(workspace.id, next),
      onEmpty: () =>
        (workspace.directories[0] ?? '').split('/').filter(Boolean).pop() || workspace.name,
    });

  useEffect(() => {
    const handler = (e: Event) => {
      if ((e as CustomEvent).detail === workspace.id) {
        startEditing();
      }
    };
    window.addEventListener('rename-workspace', handler);
    return () => window.removeEventListener('rename-workspace', handler);
  }, [workspace.id, startEditing]);

  const handleClick = useCallback(() => {
    if (!isEditing && !isActive) {
      onSelect(workspace.id);
    }
  }, [isEditing, isActive, onSelect, workspace.id]);

  const handleMoveToGroup = useCallback((groupId: string | null) => {
    useWorkspaceStore.getState().moveWorkspaceToGroup(workspace.id, groupId);
  }, [workspace.id]);

  const handleCreateGroupAndMove = useCallback(async () => {
    const store = useWorkspaceStore.getState();
    const defaultName = ts('defaultGroupName');
    const group = await store.createGroup(defaultName);
    if (group) {
      store.moveWorkspaceToGroup(workspace.id, group.id);
    }
  }, [workspace.id, ts]);

  const handleMoveToSide = useCallback((target: TSide) => {
    // Another page may be in front, such as the statistics
    onSelect(useWorkspaceStore.getState().activeWorkspaceId ?? workspace.id);
    useWorkspaceStore.getState().moveWorkspaceToSide(workspace.id, target);
  }, [onSelect, workspace.id]);

  const displayDirs = workspace.directories.map((d) => d.replace(/^\/Users\/[^/]+/, '~'));
  const portsLabel = useTabStore((state) => selectWorkspacePortsLabel(state.tabs, workspace.id));

  return (
    <div className="group relative">
      <ContextMenu>
        <ContextMenuTrigger
          className={cn(
            'relative flex cursor-pointer flex-col justify-center overflow-hidden border-l-2 px-3 py-2 transition-colors duration-75',
            isActive
              ? 'border-l-focus-indicator bg-accent text-foreground'
              : isShown
                ? 'border-l-focus-indicator/40 bg-accent/40 text-foreground hover:bg-sidebar-accent'
                : 'border-l-transparent text-muted-foreground hover:bg-sidebar-accent',
            // The box around a group already has the shade of these
            workspace.groupId && (isActive ? 'bg-foreground/10' : cn('hover:bg-foreground/5', isShown && 'bg-foreground/5')),
          )}
          style={{
            opacity: isDeleting ? 0.5 : 1,
            transition: 'opacity 150ms, background-color 75ms',
          }}
          onClick={handleClick}
          onDoubleClick={startEditing}
          role="button"
          data-workspace-item
          data-shown={isActive || isShown ? side ?? undefined : undefined}
          aria-current={isActive ? 'true' : undefined}
          tabIndex={0}
          render={<div />}
        >
          {shortcutLabel && (
            <span
              className={cn(
                'absolute right-1.5 top-1.5 rounded bg-muted px-1 py-0.5 text-[10px] font-medium leading-none text-muted-foreground transition-opacity duration-200',
                showShortcut ? 'opacity-100' : 'opacity-0',
              )}
            >
              {shortcutLabel}
            </span>
          )}
          {isEditing ? (
            <input
              ref={inputRef}
              className="w-full border-b border-accent-color bg-transparent p-0 text-sm font-medium leading-tight text-foreground outline-none"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={commit}
            />
          ) : (
            <span className="truncate border-b border-transparent pr-5 text-sm font-medium leading-tight">
              {workspace.name}
            </span>
          )}
          {displayDirs.map((dir, i) => (
            <span key={dir} className={cn('flex items-baseline gap-2 text-xs leading-tight text-muted-foreground/70', i === 0 && 'mt-1')}>
              <span className="min-w-0 flex-1 truncate">{dir}</span>
              {i === 0 && <WorkspaceContextSize workspaceId={workspace.id} tabs={tabs} />}
            </span>
          ))}
          {portsLabel && (
            <span className="mt-1 truncate text-xs leading-tight text-ui-green/80">
              {portsLabel}
            </span>
          )}
          <WorkspaceStatusIndicator workspaceId={workspace.id} tabs={tabs} />
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={startEditing}>
            <Pencil className="mr-2 h-3.5 w-3.5" />
            {t('rename')}
          </ContextMenuItem>
          {(!hasSplit || side !== 'right') && (
            <ContextMenuItem disabled={isOnlyWorkspace} onClick={() => handleMoveToSide('right')}>
              <PanelRight className="mr-2 h-3.5 w-3.5" />
              {t('moveToRight')}
            </ContextMenuItem>
          )}
          {hasSplit && side !== 'left' && (
            <ContextMenuItem onClick={() => handleMoveToSide('left')}>
              <PanelLeft className="mr-2 h-3.5 w-3.5" />
              {t('moveToLeft')}
            </ContextMenuItem>
          )}
          <ContextMenuItem onClick={() => openInNewWindow(workspace.id)}>
            <AppWindow className="mr-2 h-3.5 w-3.5" />
            {t('openInNewWindow')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <Folder className="mr-2 h-3.5 w-3.5" />
              {ts('moveToGroup')}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {groups.map((g) => (
                <ContextMenuItem
                  key={g.id}
                  disabled={workspace.groupId === g.id}
                  onClick={() => handleMoveToGroup(g.id)}
                >
                  <Folder className="mr-2 h-3.5 w-3.5" />
                  {g.name}
                </ContextMenuItem>
              ))}
              {groups.length > 0 && <ContextMenuSeparator />}
              <ContextMenuItem onClick={handleCreateGroupAndMove}>
                <FolderPlus className="mr-2 h-3.5 w-3.5" />
                {ts('newGroup')}
              </ContextMenuItem>
              {workspace.groupId && (
                <>
                  <ContextMenuSeparator />
                  <ContextMenuItem onClick={() => handleMoveToGroup(null)}>
                    <FolderMinus className="mr-2 h-3.5 w-3.5" />
                    {ts('removeFromGroup')}
                  </ContextMenuItem>
                </>
              )}
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuSeparator />
          <ContextMenuItem
            className="text-ui-red focus:text-ui-red"
            onClick={() => onDelete(workspace.id)}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" />
            {tc('delete')}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {!isEditing && (
        <button
          type="button"
          className={cn(
            'absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-foreground',
            'focus-visible:pointer-events-auto focus-visible:opacity-100',
            showShortcut && shortcutLabel
              ? 'pointer-events-none opacity-0'
              : isActive || isCheckingClose
                ? 'opacity-100'
                : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100',
          )}
          disabled={isCheckingClose || isDeleting}
          onClick={() => onClose(workspace.id)}
          aria-label={ts('closeWorkspace', { name: workspace.name })}
        >
          {isCheckingClose ? <Spinner className="h-3 w-3" /> : <X className="h-3 w-3" />}
        </button>
      )}
    </div>
  );
};

export default memo(WorkspaceItem);
