import { describe, expect, it } from 'vitest';
import { isPasteShortcut, shouldSendRawPasteKey } from '@/lib/terminal-paste';

const key = (overrides = {}) => ({
  keyCode: 86,
  ctrlKey: true,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...overrides,
});

const clipboard = (text: string) => ({
  getData: (type: string) => (type === 'text/plain' ? text : ''),
});

describe('isPasteShortcut', () => {
  it('matches Ctrl+V whatever letter the layout types', () => {
    expect(isPasteShortcut({ ...key(), key: 'ה' } as KeyboardEvent, false)).toBe(true);
  });

  it.each([
    ['Ctrl+Shift+V', { shiftKey: true }],
    ['AltGr+V', { altKey: true }],
    ['Ctrl+Meta+V', { metaKey: true }],
    ['plain V', { ctrlKey: false }],
    ['Ctrl+C', { keyCode: 67 }],
  ])('ignores %s', (_name, overrides) => {
    expect(isPasteShortcut(key(overrides), false)).toBe(false);
  });

  it('leaves Ctrl+V to the program on macOS', () => {
    expect(isPasteShortcut(key(), true)).toBe(false);
  });
});

describe('shouldSendRawPasteKey', () => {
  it('pastes when the clipboard has text', () => {
    expect(shouldSendRawPasteKey(clipboard('hello'))).toBe(false);
  });

  it('sends the raw key when there is no text or no clipboard', () => {
    expect(shouldSendRawPasteKey(clipboard(''))).toBe(true);
    expect(shouldSendRawPasteKey(null)).toBe(true);
  });
});
