import { isShellProcess } from '@/lib/tab-title';

/** Who scrolls: tmux its history, or a full-screen program itself. Such a program tells nobody its position. */
export type TScrollMode = 'history' | 'claude' | 'program' | 'none';

export interface ITerminalScroll {
  mode: TScrollMode;
  /** Lines above the newest ones */
  position: number;
  /** Lines that can be scrolled back to */
  history: number;
  rows: number;
}

export const SCROLL_FORMAT =
  '#{alternate_on}|#{mouse_any_flag}|#{scroll_position}|#{history_size}|#{pane_height}|#{pane_current_command}';

export const parseScroll = (output: string): ITerminalScroll => {
  const [alternate, mouse, position, history, rows, ...command] = output.trim().split('|');
  const state = { position: Number(position) || 0, history: Number(history) || 0, rows: Number(rows) || 0 };
  if (alternate === '1') {
    const name = command.join('|');
    // A program that was killed can leave its settings to the shell, where wheel events would be typed at the prompt
    if (mouse !== '1' || isShellProcess(`${name}|`)) return { ...state, mode: 'none' };
    return { ...state, mode: name === 'claude' ? 'claude' : 'program' };
  }
  return { ...state, mode: state.history > 0 ? 'history' : 'none' };
};

const HOME_KEY = '\x1b[1;5H';
const END_KEY = '\x1b[1;5F';
const WHEEL_UP = 64;
const WHEEL_DOWN = 65;
const MAX_NOTCHES = 6;
const PULL_PER_NOTCH_PX = 25;

/** Claude's own keys for the start of the conversation and for its latest message. */
export const CLAUDE_JUMP = { start: HOME_KEY, latest: END_KEY };

/** What the wheel sends when it turns over the middle of the terminal: the further the pull, the faster. */
export const wheelForPull = (pullPx: number, cols: number, rows: number): string => {
  const notches = Math.min(MAX_NOTCHES, Math.floor(Math.abs(pullPx) / PULL_PER_NOTCH_PX) + 1);
  const button = pullPx < 0 ? WHEEL_UP : WHEEL_DOWN;
  return `\x1b[<${button};${Math.max(1, Math.ceil(cols / 2))};${Math.max(1, Math.ceil(rows / 2))}M`.repeat(notches);
};

const MIN_THUMB_PERCENT = 6;

/** Where the thumb is on its track, in percent. */
export const getThumb = ({ position, history, rows }: ITerminalScroll): { top: number; height: number } => {
  const height = Math.max(MIN_THUMB_PERCENT, (rows / (history + rows)) * 100);
  const share = history > 0 ? Math.min(1, position / history) : 0;
  return { top: (1 - share) * (100 - height), height };
};

/** The position for a thumb at this place. The very top asks for more than there is: tmux stops at the first line. */
export const positionForThumbTop = (topPercent: number, state: ITerminalScroll): number => {
  const room = 100 - getThumb(state).height;
  if (topPercent <= 0) return MAX_POSITION;
  return Math.round((1 - Math.min(1, topPercent / room)) * state.history);
};

/** The largest number tmux accepts */
export const MAX_POSITION = 0x7fffffff;
