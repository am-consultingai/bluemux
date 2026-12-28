export const RAW_PASTE_KEY = '\x16';

const V_KEY_CODE = 86;

type TPasteKey = Pick<KeyboardEvent, 'keyCode' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>;

/** Matches keyCode rather than key, so it also works on layouts where the V key types another letter. */
export const isPasteShortcut = (event: TPasteKey, isMac: boolean): boolean =>
  !isMac
  && event.ctrlKey
  && !event.shiftKey
  && !event.altKey
  && !event.metaKey
  && event.keyCode === V_KEY_CODE;

/**
 * Programs such as Claude Code read images from the system clipboard themselves when they receive
 * the raw key, so it is still sent when there is no text to paste.
 */
export const shouldSendRawPasteKey = (clipboard: Pick<DataTransfer, 'getData'> | null): boolean =>
  !clipboard?.getData('text/plain');
