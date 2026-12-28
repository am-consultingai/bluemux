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
  open: (link: IFileLink) => void;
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

/** tmux draws long lines row by row, so only a full row followed by text tells that they belong together. */
const readLogicalLine = (terminal: Terminal, y: number): ILogicalLine => {
  const buffer = terminal.buffer.active;
  const { cols } = terminal;
  const continues = (row: ILogicalLine, next: ILogicalLine): boolean =>
    row.cells.at(-1)?.x === cols - 1 && next.text !== '' && !next.text.startsWith(' ');

  let line = readRow(buffer, y, cols);
  for (let above = y - 1; above >= 0 && y - above < MAX_WRAPPED_ROWS; above--) {
    const row = readRow(buffer, above, cols);
    if (!continues(row, line)) break;
    line = { text: row.text + line.text, cells: [...row.cells, ...line.cells] };
  }
  let last = readRow(buffer, y, cols);
  for (let below = y + 1; below < buffer.length && below - y < MAX_WRAPPED_ROWS; below++) {
    const row = readRow(buffer, below, cols);
    if (!continues(last, row)) break;
    line = { text: line.text + row.text, cells: [...line.cells, ...row.cells] };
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
  let pressed: { link: IPlacedLink; x: number; y: number } | null = null;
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
      const { text, cells } = readLogicalLine(terminal, y);
      const candidates = findPathCandidates(text)
        .filter(({ start, end }) => cells[start].y <= y && cells[end - 1].y >= y)
        .slice(0, MAX_CHECKED);
      if (candidates.length === 0) {
        callback(undefined);
        return;
      }

      const toLink = ({ start, end, path, line, column }: IPathCandidate, action: TOpenAction): ILink => {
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
      const asked = `${row}:${text}`;
      const delay = asked === lastAsked ? 0 : ASK_DELAY_MS;
      lastAsked = asked;
      askTimer = setTimeout(() => {
        handlers.check([...new Set(candidates.map(({ path }) => path))])
          .catch(() => new Map<string, TOpenAction>())
          .then((actions) => {
            // xterm would take a late answer for the row the pointer is on now
            if (request !== latestRequest) return;
            callback(pickPaths(candidates, (path) => actions.has(path)).map((it) => toLink(it, actions.get(it.path)!)));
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
    swallow(event);
    const isClick = Math.hypot(event.clientX - press.x, event.clientY - press.y) <= CLICK_RADIUS_PX;
    if (isClick && isStillThere(press.link)) handlers.open(press.link);
  };
  // tmux and full-screen programs get every click xterm sees
  const handleDown = (event: MouseEvent): void => {
    pressed = null;
    // On a Mac, Ctrl+click is the right click
    const isModified = isMac ? event.metaKey : event.ctrlKey;
    if (!hovered || event.button !== 0 || !isModified || !isStillThere(hovered)) return;
    pressed = { link: hovered, x: event.clientX, y: event.clientY };
    swallow(event);
    // The button can be released anywhere
    document.addEventListener('mouseup', handleUp, true);
  };
  element?.addEventListener('mousedown', handleDown, true);

  return {
    dispose: () => {
      latestRequest++;
      clearTimeout(askTimer);
      provider.dispose();
      render.dispose();
      element?.removeEventListener('mousedown', handleDown, true);
      document.removeEventListener('mouseup', handleUp, true);
      setHovered(null);
    },
  };
};
