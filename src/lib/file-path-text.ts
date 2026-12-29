export interface IPathCandidate {
  /** Position in the text, without quotes and without `:line`. */
  start: number;
  end: number;
  path: string;
  line?: number;
  column?: number;
}

const MAX_LENGTH = 1_000;
// Spaces only count inside quotes; without them nobody knows where a path ends
const QUOTED = /(["'`])([^"'`\n]+)\1/g;
const WORD = /[^\s"'`<>|]+/g;
const PART = /[^()[\]{},;=]+/g;
const POSITION = /:(\d+)(?::(\d+))?:?$/;

/** Markdown can swallow one of the two backslashes at the start. */
const WSL_PATH = /^\\{1,2}wsl(?:\.localhost|\$)\\[^\\]+\\[^\\]/i;
const DRIVE_PATH = /^[A-Za-z]:[\\/][^\\/]/;

const looksLikePath = (text: string): boolean => {
  if (WSL_PATH.test(text) || DRIVE_PATH.test(text)) return true;
  // Another computer: just looking there can send it the Windows login
  if (text.startsWith('\\\\') || text.startsWith('//')) return false;
  if (/^(~|\.{1,2})?\/[^/]/.test(text)) return true;
  if (text.includes('/')) return !text.startsWith('/') && /[^\d/.]/.test(text);
  // A name alone needs an extension; version numbers don't have one with a letter in front
  return /^[^.:].*\.[A-Za-z][A-Za-z0-9]{0,7}$/.test(text);
};

const toCandidate = (start: number, text: string): IPathCandidate | null => {
  const trimmed = text.replace(/[.,;:!?]+$/, '');
  const position = trimmed.match(POSITION);
  const path = position ? trimmed.slice(0, position.index) : trimmed;
  if (path.length > MAX_LENGTH || path.includes('://') || !looksLikePath(path)) return null;
  return {
    start,
    end: start + path.length,
    path,
    ...(position ? { line: parseInt(position[1], 10) } : {}),
    ...(position?.[2] ? { column: parseInt(position[2], 10) } : {}),
  };
};

/**
 * What could be paths, longest first where they overlap: a word as it is, and its parts between brackets and commas,
 * because both `Update(src/a.ts)` and `pages/[id].tsx` occur. Whether they exist is for the server to say.
 */
export const findPathCandidates = (text: string): IPathCandidate[] => {
  const found = new Map<string, IPathCandidate>();
  const add = (start: number, value: string): void => {
    const candidate = toCandidate(start, value);
    if (candidate) found.set(`${candidate.start}:${candidate.end}`, candidate);
  };

  for (const match of text.matchAll(QUOTED)) add(match.index + 1, match[2]);
  for (const word of text.matchAll(WORD)) {
    if (word[0].includes('://')) continue;
    add(word.index, word[0]);
    for (const part of word[0].matchAll(PART)) add(word.index + part.index, part[0]);
  }
  return [...found.values()].sort((a, b) => (b.end - b.start) - (a.end - a.start));
};

/** Of those that exist, the longest at each place. */
export const pickPaths = (candidates: IPathCandidate[], exists: (path: string) => boolean): IPathCandidate[] => {
  const picked: IPathCandidate[] = [];
  for (const candidate of candidates) {
    if (!exists(candidate.path)) continue;
    if (picked.some(({ start, end }) => candidate.start < end && candidate.end > start)) continue;
    picked.push(candidate);
  }
  return picked;
};
