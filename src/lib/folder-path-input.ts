import type { IFolderSearch } from '@/types/folder-search';

const splitPath = (text: string): { parent: string; typed: string } => {
  if (text === '~') return { parent: '~/', typed: '' };
  const end = text.lastIndexOf('/') + 1;
  return { parent: text.slice(0, end), typed: text.slice(end) };
};

export const enterFolder = (text: string, folder: string): string => `${splitPath(text).parent}${folder}/`;

/** The last folder in the text, also while it is being typed. Empty for the home folder and for `..`. */
export const toFolderName = (text: string): string => {
  const last = text.trim().split('/').filter(Boolean).at(-1) ?? '';
  return ['~', '.', '..'].includes(last) ? '' : last;
};

/** What Tab makes of the text: the beginning that all matches share, or the text as it is. */
export const completeFolder = (text: string, { folders, hasMore, completion }: IFolderSearch): string => {
  if (completion === null) return text;
  if (folders.length === 1 && !hasMore) return enterFolder(text, folders[0]);
  const { parent, typed } = splitPath(text);
  return completion.length > typed.length ? parent + completion : text;
};
