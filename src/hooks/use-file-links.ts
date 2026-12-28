import { useMemo, useState } from 'react';
import useConfigStore from '@/hooks/use-config-store';
import { checkFileLinks, isOnThisComputer, openFileLink } from '@/lib/file-links-client';
import type { IFileLink, IFileLinkHandlers } from '@/lib/terminal-file-links';

const useFileLinks = (tabId: string | null): { fileLinks: IFileLinkHandlers; hoveredFile: IFileLink | null } => {
  const [hoveredFile, setHoveredFile] = useState<IFileLink | null>(null);
  const isOn = useConfigStore((s) => s.fileLinksEnabled);

  const fileLinks = useMemo<IFileLinkHandlers>(() => ({
    isEnabled: () => isOn && !!tabId && isOnThisComputer(),
    check: async (paths) => (tabId ? checkFileLinks(tabId, paths) : new Map()),
    open: (link) => { if (tabId) openFileLink(tabId, link); },
    onHover: setHoveredFile,
  }), [isOn, tabId]);

  return { fileLinks, hoveredFile };
};

export default useFileLinks;
