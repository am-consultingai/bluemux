import { useCallback, useEffect, useRef, useState } from 'react';
import type { IFolderSearch } from '@/types/folder-search';

interface ILookup {
  text: string;
  result: Promise<IFolderSearch | null>;
}

const fetchFolders = async (text: string): Promise<IFolderSearch | null> => {
  try {
    const res = await fetch(`/api/workspace/folders?path=${encodeURIComponent(text)}`);
    return res.ok ? await res.json() as IFolderSearch : null;
  } catch {
    return null;
  }
};

const useFolderSearch = (initialText: string) => {
  const [text, setText] = useState(initialText);
  const [found, setFound] = useState<{ text: string; result: IFolderSearch | null } | null>(null);
  const lookupRef = useRef<ILookup | null>(null);

  /** The answer for exactly this text, which may still be on its way. */
  const lookUp = useCallback((value: string): Promise<IFolderSearch | null> => {
    if (lookupRef.current?.text !== value) lookupRef.current = { text: value, result: fetchFolders(value) };
    return lookupRef.current.result;
  }, []);

  useEffect(() => {
    let isCurrent = true;
    lookUp(text).then((result) => {
      if (isCurrent) setFound({ text, result });
    });
    return () => { isCurrent = false; };
  }, [text, lookUp]);

  return { text, setText, lookUp, result: found?.result ?? null, isCurrent: found?.text === text };
};

export default useFolderSearch;
