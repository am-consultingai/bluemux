import { useTranslations } from 'next-intl';
import useIsMac from '@/hooks/use-is-mac';
import type { IFileLink } from '@/lib/terminal-file-links';

const FileLinkHint = ({ link }: { link: IFileLink | null }) => {
  const t = useTranslations('terminal.fileLink');
  const isMac = useIsMac();
  if (!link) return null;

  return (
    <div className="pointer-events-none absolute bottom-2 left-2 z-10 max-w-[calc(100%-1rem)] truncate rounded-md bg-popover px-2 py-1 text-xs text-popover-foreground ring-1 ring-foreground/10">
      {link.action === 'blocked' ? t('blocked') : t(link.action, { key: isMac ? '⌘' : 'Ctrl' })}
    </div>
  );
};

export default FileLinkHint;
