import { create } from 'zustand';

interface INewWorkspaceDialogState {
  isOpen: boolean;
  /** How often it was opened. Reopened while it still closes, it would go on with the old form. */
  openings: number;
  setOpen: (isOpen: boolean) => void;
}

const useNewWorkspaceDialog = create<INewWorkspaceDialogState>((set) => ({
  isOpen: false,
  openings: 0,
  setOpen: (isOpen) => set((s) => ({ isOpen, openings: isOpen && !s.isOpen ? s.openings + 1 : s.openings })),
}));

export const openNewWorkspaceDialog = (): void => useNewWorkspaceDialog.getState().setOpen(true);

export default useNewWorkspaceDialog;
