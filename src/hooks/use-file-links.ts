import { useMemo, useState } from 'react';
import useConfigStore from '@/hooks/use-config-store';
import { checkFileLinks, isMouseTakenIn, isOnThisComputer, openFileLink } from '@/lib/file-links-client';
import type { IFileLink, IFileLinkHandlers } from '@/lib/terminal-file-links';

export interface IHoveredFile extends IFileLink {
  needsKey: boolean;
}

const useFileLinks = (tabId: string | null): { fileLinks: IFileLinkHandlers; hoveredFile: IHoveredFile | null } => {
  const [hoveredFile, setHoveredFile] = useState<IHoveredFile | null>(null);
  const isOn = useConfigStore((s) => s.fileLinksEnabled);
  const opensOnPlainClick = useConfigStore((s) => s.fileLinksClick === 'plain');

  const fileLinks = useMemo<IFileLinkHandlers>(() => ({
    isEnabled: () => isOn && !!tabId && isOnThisComputer(),
    opensOnPlainClick: () => opensOnPlainClick,
    check: async (paths) => (tabId ? checkFileLinks(tabId, paths) : new Map()),
    open: (link, isPlainClick) => { if (tabId) openFileLink(tabId, link, isPlainClick); },
    onHover: (link) => setHoveredFile(link && { ...link, needsKey: !opensOnPlainClick || !tabId || isMouseTakenIn(tabId) }),
  }), [isOn, opensOnPlainClick, tabId]);

  return { fileLinks, hoveredFile };
};

export default useFileLinks;
