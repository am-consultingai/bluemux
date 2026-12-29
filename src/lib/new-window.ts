import isElectron from '@/hooks/use-is-electron';

interface IElectronWindows {
  openNewWindow: (workspaceId?: string) => void;
}

const DEFAULT_SIZE = 'width=1280,height=800';

/** `noopener` also keeps the browser from copying the state of this window into the new one. */
export const openInNewWindow = (workspaceId: string): void => {
  if (isElectron) {
    (window as unknown as { electronAPI: IElectronWindows }).electronAPI.openNewWindow(workspaceId);
    return;
  }
  const isBrowserTab = window.matchMedia('(display-mode: browser)').matches;
  window.open(
    `/?workspace=${encodeURIComponent(workspaceId)}`,
    '_blank',
    isBrowserTab ? 'noopener' : `noopener,popup,${DEFAULT_SIZE}`,
  );
};
