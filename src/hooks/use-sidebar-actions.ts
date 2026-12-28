import { create } from 'zustand';
import { useRouter } from 'next/router';
import useMobileLayoutActions from '@/hooks/use-mobile-layout-actions';
import useWorkspaceStore from '@/hooks/use-workspace-store';
import useWebviewStore from '@/hooks/use-webview-store';

interface ISidebarActionsState {
  onSelectWorkspace: ((id: string) => void) | null;
  register: (handler: (id: string) => void) => void;
  unregister: () => void;
}

const useSidebarActions = create<ISidebarActionsState>((set) => ({
  onSelectWorkspace: null,
  register: (handler) => set({ onSelectWorkspace: handler }),
  unregister: () => set({ onSelectWorkspace: null }),
}));

export const useSelectWorkspace = () => {
  const router = useRouter();
  const registeredOnDesktop = useSidebarActions((s) => s.onSelectWorkspace);
  const registeredOnMobile = useMobileLayoutActions((s) => s.onSelectWorkspace);
  const registered = registeredOnDesktop ?? registeredOnMobile;

  return (workspaceId: string) => {
    useWebviewStore.getState().hide();
    if (registered) {
      registered(workspaceId);
    } else {
      const { activeWorkspaceId } = useWorkspaceStore.getState();
      if (workspaceId !== activeWorkspaceId) {
        useWorkspaceStore.getState().switchWorkspace(workspaceId);
      }
      if (router.pathname !== '/') {
        router.push('/');
      }
    }
  };
};

export default useSidebarActions;
