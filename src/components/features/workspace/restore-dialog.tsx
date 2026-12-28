import { useState } from 'react';
import dayjs from 'dayjs';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import useRestoreStore, { isSelectable } from '@/hooks/use-restore-store';
import { cn } from '@/lib/utils';
import type { IRestorableConversation } from '@/types/restore';

const groupByWorkspace = (items: IRestorableConversation[]): IRestorableConversation[][] => {
  const groups = new Map<string, IRestorableConversation[]>();
  for (const item of items) groups.set(item.workspaceId, [...(groups.get(item.workspaceId) ?? []), item]);
  return [...groups.values()];
};

const RestoreDialog = () => {
  const t = useTranslations('terminal.restore');
  const items = useRestoreStore((s) => s.items);
  const isAnswered = useRestoreStore((s) => s.isAnswered);
  const answer = useRestoreStore((s) => s.answer);
  const [deselected, setDeselected] = useState<ReadonlySet<string>>(new Set());
  const [isForgetting, setIsForgetting] = useState(false);

  const waiting = items.filter((item) => !item.isRestoring);
  const selected = waiting.filter((item) => isSelectable(item) && !deselected.has(item.tabId));
  const isOpen = !isAnswered && waiting.some(isSelectable);

  const select = (tabIds: string[], isSelected: boolean) => {
    const next = new Set(deselected);
    for (const tabId of tabIds) {
      if (isSelected) next.delete(tabId);
      else next.add(tabId);
    }
    setDeselected(next);
  };

  const finish = (...args: Parameters<typeof answer>) => {
    setIsForgetting(false);
    setDeselected(new Set());
    answer(...args);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) finish('later'); }}>
      <DialogContent className="flex max-h-[85dvh] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
          {groupByWorkspace(waiting).map((group) => {
            const tabIds = group.filter(isSelectable).map((item) => item.tabId);
            const count = tabIds.filter((tabId) => !deselected.has(tabId)).length;
            return (
              <section key={group[0].workspaceId} className="space-y-1">
                <label className="flex min-h-8 cursor-pointer items-center gap-3 text-sm font-medium">
                  <Checkbox
                    checked={tabIds.length > 0 && count === tabIds.length}
                    indeterminate={count > 0 && count < tabIds.length}
                    disabled={tabIds.length === 0}
                    onCheckedChange={(checked) => select(tabIds, checked)}
                  />
                  <span className="truncate">{group[0].workspaceName}</span>
                </label>
                {group.map((item) => (
                  <label
                    key={item.tabId}
                    className={cn(
                      'ml-7 flex items-start gap-3 rounded-md py-1.5',
                      isSelectable(item) ? 'cursor-pointer' : 'opacity-60',
                    )}
                  >
                    <Checkbox
                      className="mt-0.5"
                      checked={isSelectable(item) && !deselected.has(item.tabId)}
                      disabled={!isSelectable(item)}
                      onCheckedChange={(checked) => select([item.tabId], checked)}
                    />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="line-clamp-2 break-words">
                        {item.tabName && <span className="text-muted-foreground">{item.tabName} · </span>}
                        {item.lastPrompt ?? t('noPrompt')}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.blockedBy ? t(`blocked.${item.blockedBy}`) : dayjs(item.lastActiveAt).fromNow()} · {item.cwd}
                      </span>
                    </span>
                  </label>
                ))}
              </section>
            );
          })}
        </div>

        {isForgetting ? (
          <DialogFooter className="sm:items-center">
            <p className="flex-1 text-sm text-muted-foreground">{t('forgetConfirm')}</p>
            <Button variant="outline" onClick={() => setIsForgetting(false)}>{t('back')}</Button>
            <Button variant="destructive" onClick={() => finish('forget', waiting.map((item) => item.tabId))}>
              {t('forget')}
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter>
            <Button variant="ghost" className="sm:mr-auto" onClick={() => setIsForgetting(true)}>{t('forget')}</Button>
            <Button variant="outline" onClick={() => finish('later')}>{t('later')}</Button>
            <Button
              disabled={selected.length === 0}
              onClick={() => finish('restore', selected.map((item) => item.tabId))}
            >
              {t('restore', { count: selected.length })}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default RestoreDialog;
