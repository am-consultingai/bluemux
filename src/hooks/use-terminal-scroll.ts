import { useCallback, useEffect, useRef, useState } from 'react';
import type { ITerminalScroll } from '@/lib/terminal-scroll';

const QUERY_INTERVAL_MS = 250;

interface IUseTerminalScrollOptions {
  /** Another tab in the pane has its own position */
  sessionName: string | undefined;
  query: () => void;
}

/**
 * Asks tmux only while the answer shows: with the pointer at the edge, or scrolled back. A terminal that prints in the
 * background costs nothing.
 */
const useTerminalScroll = ({ sessionName, query }: IUseTerminalScrollOptions) => {
  const [answer, setAnswer] = useState<{ sessionName: string | undefined; state: ITerminalScroll } | null>(null);
  const [isNearEdge, setIsNearEdge] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isWatchedRef = useRef(false);

  const scroll = answer && answer.sessionName === sessionName ? answer.state : null;
  const isScrolledBack = scroll?.mode === 'history' && scroll.position > 0;

  useEffect(() => {
    isWatchedRef.current = isNearEdge || isScrolledBack;
  }, [isNearEdge, isScrolledBack]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const ask = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      query();
    }, QUERY_INTERVAL_MS);
  }, [query]);

  const handleOutput = useCallback(() => {
    if (isWatchedRef.current) ask();
  }, [ask]);

  const handleNearEdge = useCallback((isNear: boolean) => {
    setIsNearEdge(isNear);
    if (isNear) query();
  }, [query]);

  const handleState = useCallback((state: ITerminalScroll) => {
    // In copy mode tmux shows what was there when it began, while the history goes on growing
    setAnswer((prev) => {
      const last = prev?.sessionName === sessionName ? prev?.state : undefined;
      const wasBack = last?.mode === 'history' && last.position > 0;
      const history = wasBack && state.position > 0 ? Math.max(last.history, state.position) : state.history;
      return { sessionName, state: { ...state, history } };
    });
  }, [sessionName]);

  return { scroll, isNearEdge, isScrolledBack, handleOutput, handleWheel: ask, handleNearEdge, handleState };
};

export default useTerminalScroll;
