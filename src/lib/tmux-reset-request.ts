const KEY = 'pmux-tmux-reset';

/** Opening /reset is not enough to reset tmux, because any site can send the browser there. */
export const requestTmuxReset = (): void => {
  sessionStorage.setItem(KEY, '1');
  window.location.href = '/reset';
};

export const isTmuxResetRequested = (): boolean => sessionStorage.getItem(KEY) !== null;

export const clearTmuxResetRequest = (): void => sessionStorage.removeItem(KEY);
