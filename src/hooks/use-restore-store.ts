import { create } from 'zustand';
import { toast } from 'sonner';
import { t } from '@/lib/i18n';
import type { IRestorableConversation, IRestoreState } from '@/types/restore';

interface IRestoreStore extends IRestoreState {
  fetch: () => Promise<void>;
  answer: (action: 'restore' | 'forget' | 'later', tabIds?: string[]) => Promise<void>;
}

let lastFetch = 0;
let lastApplied = 0;

const useRestoreStore = create<IRestoreStore>((set, get) => ({
  items: [],
  isAnswered: true,

  fetch: async () => {
    const id = ++lastFetch;
    try {
      const res = await fetch('/api/restore');
      const state = res.ok ? await res.json() as IRestoreState : null;
      if (!state || id < lastApplied) return;
      lastApplied = id;
      set(state);
    } catch {
      // the next event or connection fetches again
    }
  },

  answer: async (action, tabIds = []) => {
    set({ isAnswered: true });
    const res = await fetch('/api/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, tabIds }),
    }).catch(() => null);
    if (!res?.ok) toast.error(t('terminal', 'restoreFailed'));
    await get().fetch();
  },
}));

export const isSelectable = (item: IRestorableConversation): boolean => !item.blockedBy && !item.isRestoring;

export default useRestoreStore;
