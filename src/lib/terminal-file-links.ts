import type { IBuffer, IDisposable, ILink, Terminal } from '@xterm/xterm';
import { findPathCandidates, pickPaths } from '@/lib/file-path-text';
import type { IPathCandidate } from '@/lib/file-path-text';
import type { TOpenAction } from '@/types/open-file';

const MAX_WRAPPED_ROWS = 5;
const MAX_CHECKED = 20;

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

/** Ctrl+click (Cmd+click) on the path of an existing file. To be attached after all other kinds of links. */
export const attachTerminalFileLinks = (terminal: Terminal, handlers: IFileLinkHandlers): IDisposable => {
  const element = terminal.element;
  let hovered: IFileLink | null = null;

  const setHovered = (link: IFileLink | null): void => {
    hovered = link;
    handlers.onHover(link);
  };

  const provider = terminal.registerLinkProvider({
    provideLinks: (row, callback) => {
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
        const link: IFileLink = { path, line, column, action };
        const last = cells[end - 1];
        return {
          text: path,
          range: { start: { x: cells[start].x + 1, y: cells[start].y + 1 }, end: { x: last.x + 1, y: last.y + 1 } },
          // The click is handled below, before tmux gets it
          activate: () => {},
          hover: () => setHovered(link),
          leave: () => setHovered(null),
        };
      };
      handlers.check([...new Set(candidates.map(({ path }) => path))]).then(
        (actions) => callback(pickPaths(candidates, (path) => actions.has(path)).map((it) => toLink(it, actions.get(it.path)!))),
        () => callback(undefined),
      );
    },
  });

  let pressed: IFileLink | null = null;
  const swallow = (event: MouseEvent): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  // tmux and full-screen programs get every click xterm sees
  const handleDown = (event: MouseEvent): void => {
    if (!hovered || event.button !== 0 || !(event.ctrlKey || event.metaKey)) return;
    pressed = hovered;
    swallow(event);
  };
  const handleUp = (event: MouseEvent): void => {
    if (!pressed || event.button !== 0) return;
    const link = pressed;
    pressed = null;
    swallow(event);
    if (link === hovered) handlers.open(link);
  };
  element?.addEventListener('mousedown', handleDown, true);
  element?.addEventListener('mouseup', handleUp, true);

  return {
    dispose: () => {
      provider.dispose();
      element?.removeEventListener('mousedown', handleDown, true);
      element?.removeEventListener('mouseup', handleUp, true);
      setHovered(null);
    },
  };
};
