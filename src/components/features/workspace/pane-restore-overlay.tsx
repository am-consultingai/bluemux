import dayjs from 'dayjs';
import { useTranslations } from 'next-intl';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Spinner from '@/components/ui/spinner';
import useRestoreStore from '@/hooks/use-restore-store';
import type { IRestorableConversation } from '@/types/restore';

interface IPaneRestoreOverlayProps {
  item: IRestorableConversation;
  onOpenTerminal: () => void;
}

const PaneRestoreOverlay = ({ item, onOpenTerminal }: IPaneRestoreOverlayProps) => {
  const t = useTranslations('terminal.restore');

  if (item.isRestoring) {
    return (
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Spinner className="h-5 w-5" />
        <span className="text-sm">{t('restoring')}</span>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 px-6">
      <History className="h-5 w-5 text-muted-foreground" />
      <div className="flex max-w-sm flex-col items-center gap-1 text-center">
        <span className="line-clamp-2 break-words text-sm">{item.lastPrompt ?? t('noPrompt')}</span>
        <span className="max-w-full truncate text-xs text-muted-foreground">
          {item.cwd} · {dayjs(item.lastActiveAt).fromNow()}
        </span>
        {item.blockedBy && <span className="text-xs text-muted-foreground">{t(`blocked.${item.blockedBy}`)}</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          size="sm"
          disabled={!!item.blockedBy}
          onClick={() => useRestoreStore.getState().answer('restore', [item.tabId])}
        >
          {t('restoreOne')}
        </Button>
        <Button variant="outline" size="sm" onClick={onOpenTerminal}>
          {t('openTerminal')}
        </Button>
      </div>
    </div>
  );
};

export default PaneRestoreOverlay;
