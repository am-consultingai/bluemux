import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Folder, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import Spinner from '@/components/ui/spinner';
import { useAgentInstallCheck } from '@/hooks/use-agent-install-check';
import useFolderSearch from '@/hooks/use-folder-search';
import useIsMobile from '@/hooks/use-is-mobile';
import useNewWorkspaceDialog from '@/hooks/use-new-workspace-dialog';
import { useSelectWorkspace } from '@/hooks/use-sidebar-actions';
import useVisibleArea from '@/hooks/use-visible-area';
import useWorkspaceStore from '@/hooks/use-workspace-store';
import { completeFolder, enterFolder, toFolderName } from '@/lib/folder-path-input';
import { cn } from '@/lib/utils';

const HOME = '~/';
const COMPOSING_KEY_CODE = 229;
const DIALOG_MARGIN = 32;
const MAX_NAME_LENGTH = 100;

interface IOption {
  id: string;
  label: string;
  path: string;
  isRecent?: boolean;
}

type TEnsureAgentInstalled = ReturnType<typeof useAgentInstallCheck>['ensureAgentInstalled'];

const NewWorkspaceForm = ({ ensureAgentInstalled }: { ensureAgentInstalled: TEnsureAgentInstalled }) => {
  const t = useTranslations('workspace');
  const tc = useTranslations('common');
  const id = useId();
  const isMobile = useIsMobile();
  const setOpen = useNewWorkspaceDialog((s) => s.setOpen);
  const selectWorkspace = useSelectWorkspace();
  const { text, setText, lookUp, result, resultText, isCurrent } = useFolderSearch(HOME);
  const inputRef = useRef<HTMLInputElement>(null);
  /** What the user made of the name. Until then, and once it is empty again, it follows the folder. */
  const [ownName, setOwnName] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [hasNoMatch, setHasNoMatch] = useState(false);
  const [hasTried, setHasTried] = useState(false);
  const isClosedRef = useRef(false);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    fetch('/api/workspace/folders')
      .then((res) => (res.ok ? res.json() : { recent: [] }))
      .then((data: { recent: string[] }) => setRecent(data.recent))
      .catch(() => {});
  }, []);

  useEffect(() => {
    isClosedRef.current = false;
    return () => { isClosedRef.current = true; };
  }, []);

  /** The form stays until the closing animation ends, and another one may be open by then. */
  const isClosed = () => isClosedRef.current || !useNewWorkspaceDialog.getState().isOpen;

  const isAtStart = text === HOME || text.trim() === '';
  const options: IOption[] = [
    ...(isAtStart ? recent.map((path) => ({ id: `${id}-recent-${path}`, label: path, path: `${path}/`, isRecent: true })) : []),
    ...(result?.folders ?? []).map((name) => ({ id: `${id}-folder-${name}`, label: name, path: enterFolder(resultText, name) })),
  ];
  const active = options[activeIndex];
  const name = ownName || toFolderName(text).slice(0, MAX_NAME_LENGTH);

  const change = (value: string) => {
    setText(value);
    setActiveIndex(-1);
    setHasNoMatch(false);
    setHasTried(false);
  };

  const take = (path: string) => {
    change(path);
    if (!isMobile) inputRef.current?.focus();
  };

  const complete = async () => {
    const found = await lookUp(text);
    if (!found || inputRef.current?.value !== text) return;
    if (found.completion === null) setHasNoMatch(true);
    else change(completeFolder(text, found));
  };

  const create = async (startsClaude: boolean) => {
    if (isCreating) return;
    setIsCreating(true);
    setHasTried(true);
    try {
      const found = await lookUp(text);
      if (!found?.exists || isClosed()) return;
      if (startsClaude && !(await ensureAgentInstalled('claude'))) return;
      if (isClosed()) return;
      const workspace = await useWorkspaceStore.getState().createWorkspace(text, name.trim(), undefined, undefined, startsClaude);
      if (!workspace || isClosed()) return;
      setOpen(false);
      selectWorkspace(workspace.id);
    } finally {
      setIsCreating(false);
    }
  };

  const move = (step: number) => {
    if (options.length === 0) return;
    const next = activeIndex < 0 ? (step > 0 ? 0 : options.length - 1) : (activeIndex + step + options.length) % options.length;
    setActiveIndex(next);
    document.getElementById(options[next].id)?.scrollIntoView({ block: 'nearest' });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // Safari reports the Enter that ends composing as an ordinary one, except for its key code
    if (event.nativeEvent.isComposing || event.keyCode === COMPOSING_KEY_CODE) return;
    if (event.key === 'Enter' && event.repeat) {
      event.preventDefault();
      return;
    }
    const handlers: Record<string, () => void> = {
      Tab: complete,
      ArrowDown: () => move(1),
      ArrowUp: () => move(-1),
      Enter: () => (active ? take(active.path) : create(!(event.ctrlKey || event.metaKey))),
    };
    const handler = handlers[event.key];
    if (!handler || (event.key === 'Tab' && event.shiftKey)) return;
    event.preventDefault();
    handler();
  };

  const handleNameKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'Enter' || event.repeat || event.nativeEvent.isComposing || event.keyCode === COMPOSING_KEY_CODE) return;
    event.preventDefault();
    create(!(event.ctrlKey || event.metaKey));
  };

  const problem = !isCurrent ? null
    : result === null || result.isUnreachable ? t('folderUnreachable')
      : hasNoMatch ? t('folderNoMatch')
        : !result.exists && (hasTried || result.folders.length === 0) ? t('folderMissing') : null;
  const isBlocked = isCreating || (isCurrent && !!result && !result.isUnreachable && !result.exists);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t('newTitle')}</DialogTitle>
        <DialogDescription id={`${id}-hint`}>{t(isMobile ? 'folderHintTouch' : 'folderHint')}</DialogDescription>
      </DialogHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <Input
          ref={inputRef}
          role="combobox"
          aria-label={t('folder')}
          aria-describedby={`${id}-hint ${id}-problem`}
          aria-expanded={options.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={active?.id}
          aria-autocomplete="list"
          className="font-mono"
          value={text}
          onChange={(event) => change(event.target.value)}
          onKeyDown={handleKeyDown}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <p id={`${id}-problem`} role="status" className="min-h-4 text-xs text-ui-red">{problem}</p>
        <div id={`${id}-list`} role="listbox" aria-label={t('folder')} className="h-56 min-h-0 overflow-y-auto">
          {options.map((option, index) => (
            <div
              key={option.id}
              id={option.id}
              role="option"
              aria-selected={index === activeIndex}
              className={cn(
                'flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-accent',
                index === activeIndex && 'bg-accent',
              )}
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => { if (event.detail <= 1) take(option.path); }}
            >
              {option.isRecent
                ? <History className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t('recent')} />
                : <Folder className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />}
              <span className="truncate">{option.label}</span>
            </div>
          ))}
          {result?.hasMore && <p className="px-2 py-1 text-xs text-muted-foreground">{t('folderMore')}</p>}
        </div>
        <div className="flex items-center gap-3">
          <Label htmlFor={`${id}-name`} className="shrink-0 text-sm">{t('name')}</Label>
          <Input
            id={`${id}-name`}
            value={name}
            placeholder={t('nameAutomatic')}
            maxLength={MAX_NAME_LENGTH}
            onChange={(event) => setOwnName(event.target.value)}
            onKeyDown={handleNameKeyDown}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>

      <DialogFooter>
        <Button variant="ghost" className="max-sm:hidden sm:mr-auto" onClick={() => setOpen(false)}>
          {tc('cancel')}
        </Button>
        <Button variant="outline" disabled={isBlocked} onClick={() => create(false)}>
          {t('openTerminal')}
        </Button>
        <Button disabled={isBlocked} onClick={() => create(true)}>
          {isCreating && <Spinner className="mr-1.5 h-3.5 w-3.5" />}
          {t('openClaude')}
        </Button>
      </DialogFooter>
    </>
  );
};

const NewWorkspaceDialog = () => {
  const isOpen = useNewWorkspaceDialog((s) => s.isOpen);
  const openings = useNewWorkspaceDialog((s) => s.openings);
  const setOpen = useNewWorkspaceDialog((s) => s.setOpen);
  const isMobile = useIsMobile();
  const { ensureAgentInstalled, installDialogs } = useAgentInstallCheck();
  const area = useVisibleArea(isOpen && isMobile);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent
          className="flex max-h-[85dvh] flex-col sm:max-w-md"
          style={area ? { top: area.top + area.height / 2, maxHeight: area.height - DIALOG_MARGIN } : undefined}
          {...(isMobile ? { initialFocus: false as const } : {})}
        >
          <NewWorkspaceForm key={openings} ensureAgentInstalled={ensureAgentInstalled} />
        </DialogContent>
      </Dialog>
      {installDialogs}
    </>
  );
};

export default NewWorkspaceDialog;
