import type { IBuffer, IDisposable, ILink, Terminal } from '@xterm/xterm';
import { isMac } from '@/lib/keyboard-shortcuts';
import { findPathCandidates, pickPaths } from '@/lib/file-path-text';
import type { IPathCandidate } from '@/lib/file-path-text';
import type { TOpenAction } from '@/types/open-file';

const MAX_WRAPPED_ROWS = 5;
const MAX_CHECKED = 50;
/** So that the pointer can cross many rows without asking for each. */
const ASK_DELAY_MS = 80;
/** More than this is a drag, not a click. */
const CLICK_RADIUS_PX = 5;
/** A second click within this time selects the word instead. */
const DOUBLE_CLICK_MS = 250;
/** The click that brings the window to the front comes just after its focus event. */
const WINDOW_ENTERED_MS = 300;
/** How far from the edge Claude may break a long path. */
const BREAK_MARGIN_COLS = 8;

export interface IFileLink {
  path: string;
  line?: number;
  column?: number;
  action: TOpenAction;
}

export interface IFileLinkHandlers {
  isEnabled: () => boolean;
  /** What a click on these would do; paths that don't exist are left out. */
  check: (paths: string[]) => Promise<Map<string, TOpenAction>>;
  /** Without Ctrl. */
  opensOnPlainClick: () => boolean;
  open: (link: IFileLink, isPlainClick: boolean) => void;
  onHover: (link: IFileLink | null) => void;
}

interface ILogicalLine {
  text: string;
  /** For each character of the text, the cell it is in. */
  cells: { x: number; y: number }[];
}

const readRow = (buffer: IBuffer, y: number, cols: number): ILogicalLine => {
  const line = buffer.getLine(y);
  const cells: ILogicalLine['cells'] = [];
  let text = '';
  for (let x = 0; line && x < cols; x++) {
    const cell = line.getCell(x);
    // The second half of a wide character
    if (!cell || cell.getWidth() === 0) continue;
    const chars = cell.getChars() || ' ';
    text += chars;
    for (let i = 0; i < chars.length; i++) cells.push({ x, y });
  }
  const length = text.trimEnd().length;
  return { text: text.slice(0, length), cells: cells.slice(0, length) };
};

interface IRowJoin {
  continues: (row: ILogicalLine, next: ILogicalLine, cols: number) => boolean;
  isIndentDropped: boolean;
}

/** tmux draws long lines row by row, so only a full row followed by text tells that they belong together. */
const WRAPPED: IRowJoin = {
  continues: (row, next, cols) => row.cells.at(-1)?.x === cols - 1 && next.text !== '' && !next.text.startsWith(' '),
  isIndentDropped: false,
};

/** Claude breaks lines itself and indents the next row. That is a guess, so only paths that exist may come of it. */
const INDENTED: IRowJoin = {
  continues: (row, next, cols) => (row.cells.at(-1)?.x ?? -1) >= cols - BREAK_MARGIN_COLS && /^\s+\S/.test(next.text),
  isIndentDropped: true,
};

const dropIndent = ({ text, cells }: ILogicalLine): ILogicalLine => {
  const indent = text.length - text.trimStart().length;
  return { text: text.slice(indent), cells: cells.slice(indent) };
};

const readLogicalLine = (terminal: Terminal, y: number, { continues, isIndentDropped }: IRowJoin): ILogicalLine => {
  const buffer = terminal.buffer.active;
  const { cols } = terminal;
  const join = (first: ILogicalLine, next: ILogicalLine): ILogicalLine => {
    const rest = isIndentDropped ? dropIndent(next) : next;
    return { text: first.text + rest.text, cells: [...first.cells, ...rest.cells] };
  };

  let line = readRow(buffer, y, cols);
  let first = line;
  for (let above = y - 1; above >= 0 && y - above < MAX_WRAPPED_ROWS; above--) {
    const row = readRow(buffer, above, cols);
    if (!continues(row, first, cols)) break;
    line = join(row, line);
    first = row;
  }
  let last = readRow(buffer, y, cols);
  for (let below = y + 1; below < buffer.length && below - y < MAX_WRAPPED_ROWS; below++) {
    const row = readRow(buffer, below, cols);
    if (!continues(last, row, cols)) break;
    line = join(line, row);
    last = row;
  }
  return line;
};

interface IPlacedLink extends IFileLink {
  /** Where the path stands, and what stood there when the server was asked. */
  cells: ILogicalLine['cells'];
  text: string;
}

const readCells = (terminal: Terminal, cells: ILogicalLine['cells']): string => {
  const buffer = terminal.buffer.active;
  let text = '';
  let previous: { x: number; y: number } | null = null;
  for (const cell of cells) {
    // Characters outside the basic plane take two places in a string, but one cell
    if (previous?.x !== cell.x || previous.y !== cell.y) text += buffer.getLine(cell.y)?.getCell(cell.x)?.getChars() || ' ';
    previous = cell;
  }
  return text;
};

/** Ctrl+click (Cmd+click on a Mac) on the path of an existing file. To be attached after all other kinds of links. */
export const attachTerminalFileLinks = (terminal: Terminal, handlers: IFileLinkHandlers): IDisposable => {
  const element = terminal.element;
  let hovered: IPlacedLink | null = null;
  let pressed: { link: IPlacedLink; x: number; y: number; isPlain: boolean } | null = null;
  let openTimer: ReturnType<typeof setTimeout> | undefined;
  let windowEnteredAt = 0;
  let lastAsked = '';
  let latestRequest = 0;
  let askTimer: ReturnType<typeof setTimeout> | undefined;

  const setHovered = (link: IPlacedLink | null): void => {
    if (hovered === link) return;
    hovered = link;
    handlers.onHover(link);
  };
  // Rows are redrawn in place, and xterm keeps the links it once got for a row
  const isStillThere = (link: IPlacedLink): boolean => readCells(terminal, link.cells) === link.text;

  const provider = terminal.registerLinkProvider({
    provideLinks: (row, callback) => {
      const request = ++latestRequest;
      clearTimeout(askTimer);
      if (!handlers.isEnabled()) {
        callback(undefined);
        return;
      }
      const y = row - 1;
      const wrapped = readLogicalLine(terminal, y, WRAPPED);
      const indented = readLogicalLine(terminal, y, INDENTED);
      const findOnRow = ({ text, cells }: ILogicalLine): IPathCandidate[] =>
        findPathCandidates(text).filter(({ start, end }) => cells[start].y <= y && cells[end - 1].y >= y);
      const broken = findOnRow(indented).filter(({ start, end }) => indented.cells[start].y !== indented.cells[end - 1].y);
      const whole = findOnRow(wrapped);
      const candidates = [...broken.slice(0, MAX_CHECKED / 2), ...whole].slice(0, MAX_CHECKED);
      if (candidates.length === 0) {
        callback(undefined);
        return;
      }

      const toLink = ({ start, end, path, line, column }: IPathCandidate, cells: ILogicalLine['cells'], action: TOpenAction): ILink => {
        const placed: IPlacedLink = { path, line, column, action, cells: cells.slice(start, end), text: path };
        const last = cells[end - 1];
        return {
          text: path,
          range: { start: { x: cells[start].x + 1, y: cells[start].y + 1 }, end: { x: last.x + 1, y: last.y + 1 } },
          // The click is handled below, before tmux gets it
          activate: () => {},
          hover: () => setHovered(isStillThere(placed) ? placed : null),
          leave: () => setHovered(null),
        };
      };
      // On a busy screen xterm asks for the same row again and again
      const asked = `${row}:${wrapped.text}:${indented.text}`;
      const delay = asked === lastAsked ? 0 : ASK_DELAY_MS;
      lastAsked = asked;
      askTimer = setTimeout(() => {
        handlers.check([...new Set(candidates.map(({ path }) => path))])
          .catch(() => new Map<string, TOpenAction>())
          .then((actions) => {
            // xterm would take a late answer for the row the pointer is on now
            if (request !== latestRequest) return;
            const pick = (from: IPathCandidate[]) => pickPaths(from, (path) => actions.has(path));
            const pickedBroken = pick(broken);
            const taken = new Set(pickedBroken.flatMap(({ start, end }) => indented.cells.slice(start, end)).map(({ x, y: cellY }) => `${x}:${cellY}`));
            const pickedWhole = pick(whole).filter(({ start, end }) =>
              !wrapped.cells.slice(start, end).some(({ x, y: cellY }) => taken.has(`${x}:${cellY}`)));
            callback([
              ...pickedBroken.map((it) => toLink(it, indented.cells, actions.get(it.path)!)),
              ...pickedWhole.map((it) => toLink(it, wrapped.cells, actions.get(it.path)!)),
            ]);
          });
      }, delay);
    },
  });
  const render = terminal.onRender(() => {
    if (hovered && !isStillThere(hovered)) setHovered(null);
  });

  const swallow = (event: MouseEvent): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const handleUp = (event: MouseEvent): void => {
    if (event.button !== 0) return;
    document.removeEventListener('mouseup', handleUp, true);
    const press = pressed;
    pressed = null;
    if (!press) return;
    if (!press.isPlain) swallow(event);
    const isClick = Math.hypot(event.clientX - press.x, event.clientY - press.y) <= CLICK_RADIUS_PX;
    if (!isClick || !isStillThere(press.link)) return;
    if (press.isPlain) openTimer = setTimeout(() => handlers.open(press.link, true), DOUBLE_CLICK_MS);
    else handlers.open(press.link, false);
  };
  const handleWindowFocus = (): void => { windowEnteredAt = Date.now(); };
  /** One that only opens the file: not the first click into the terminal, and not part of a double click or a selection. */
  const isPlainClick = (event: MouseEvent): boolean =>
    handlers.opensOnPlainClick()
    && event.detail === 1
    && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
    && !!element?.contains(document.activeElement)
    && Date.now() - windowEnteredAt > WINDOW_ENTERED_MS;
  // tmux and full-screen programs get every click xterm sees. A plain click is theirs too, so that selecting keeps working
  const handleDown = (event: MouseEvent): void => {
    pressed = null;
    clearTimeout(openTimer);
    // On a Mac, Ctrl+click is the right click
    const isModified = isMac ? event.metaKey : event.ctrlKey;
    if (!hovered || event.button !== 0 || !isStillThere(hovered)) return;
    if (!isModified && !isPlainClick(event)) return;
    pressed = { link: hovered, x: event.clientX, y: event.clientY, isPlain: !isModified };
    if (isModified) swallow(event);
    // The button can be released anywhere
    document.addEventListener('mouseup', handleUp, true);
  };
  element?.addEventListener('mousedown', handleDown, true);
  window.addEventListener('focus', handleWindowFocus);

  return {
    dispose: () => {
      latestRequest++;
      clearTimeout(askTimer);
      clearTimeout(openTimer);
      window.removeEventListener('focus', handleWindowFocus);
      provider.dispose();
      render.dispose();
      element?.removeEventListener('mousedown', handleDown, true);
      document.removeEventListener('mouseup', handleUp, true);
      setHovered(null);
    },
  };
};
