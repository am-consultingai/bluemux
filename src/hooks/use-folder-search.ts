import { useCallback, useEffect, useRef, useState } from 'react';
import type { IFolderSearch } from '@/types/folder-search';

interface ILookup {
  text: string;
  answer: Promise<IFolderSearch | null>;
}

const fetchFolders = async (text: string): Promise<IFolderSearch | null> => {
  try {
    const res = await fetch(`/api/workspace/folders?path=${encodeURIComponent(text)}`);
    return res.ok ? await res.json() as IFolderSearch : null;
  } catch {
    return null;
  }
};

/** Has one request under way at a time; while it runs, only the newest text waits. */
const useFolderSearch = (initialText: string) => {
  const [text, setText] = useState(initialText);
  const [found, setFound] = useState<{ text: string; result: IFolderSearch | null } | null>(null);
  const lookupRef = useRef<ILookup | null>(null);

  /** The answer for exactly this text, which may still be on its way. */
  const lookUp = useCallback((value: string): Promise<IFolderSearch | null> => {
    const previous = lookupRef.current;
    if (previous?.text === value) return previous.answer;

    const run = async (): Promise<IFolderSearch | null> => {
      await previous?.answer;
      if (lookupRef.current !== lookup) return null;
      const result = await fetchFolders(value);
      if (lookupRef.current !== lookup) return result;
      setFound({ text: value, result });
      // Asking again may help
      if (!result || result.isUnreachable) lookupRef.current = null;
      return result;
    };
    const lookup: ILookup = { text: value, answer: Promise.resolve().then(run) };
    lookupRef.current = lookup;
    return lookup.answer;
  }, []);

  useEffect(() => {
    lookUp(text);
  }, [text, lookUp]);

  return {
    text,
    setText,
    lookUp,
    result: found?.result ?? null,
    resultText: found?.text ?? initialText,
    isCurrent: found?.text === text,
  };
};

export default useFolderSearch;
