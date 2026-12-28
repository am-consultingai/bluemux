import { create } from 'zustand';

interface INewWorkspaceDialogState {
  isOpen: boolean;
  setOpen: (isOpen: boolean) => void;
}

const useNewWorkspaceDialog = create<INewWorkspaceDialogState>((set) => ({
  isOpen: false,
  setOpen: (isOpen) => set({ isOpen }),
}));

export const openNewWorkspaceDialog = (): void => useNewWorkspaceDialog.getState().setOpen(true);

export default useNewWorkspaceDialog;
