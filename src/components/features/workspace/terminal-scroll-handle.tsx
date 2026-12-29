import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowDownToLine, ArrowUpToLine, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  CLAUDE_JUMP,
  getThumb,
  positionForThumbTop,
  wheelForPull,
  type ITerminalScroll,
} from '@/lib/terminal-scroll';

const PULL_INTERVAL_MS = 60;
const PAGE_KEYS: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };

interface ITerminalScrollHandleProps {
  scroll: ITerminalScroll | null;
  isNearEdge: boolean;
  onScrollTo: (position: number) => void;
  sendStdin: (data: string) => void;
  getSize: () => { cols: number; rows: number };
}

const JumpButton = ({ isStart, onClick }: { isStart?: boolean; onClick: () => void }) => {
  const t = useTranslations('terminal');
  const label = t(isStart ? 'scrollToStart' : 'scrollToLatest');
  const Icon = isStart ? ArrowUpToLine : ArrowDownToLine;
  return (
    <button
      type="button"
      className="pointer-events-auto flex h-5 w-5 items-center justify-center rounded border border-border bg-background/90 text-muted-foreground hover:text-foreground"
      aria-label={label}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icon className="h-3 w-3" />
    </button>
  );
};

/** Shows the position, and is dragged to one. For the history of tmux. */
const HistoryBar = ({ scroll, onScrollTo }: { scroll: ITerminalScroll; onScrollTo: (position: number) => void }) => {
  const t = useTranslations('terminal');
  const trackRef = useRef<HTMLDivElement>(null);
  const grabOffsetRef = useRef(0);
  const [dragTop, setDragTop] = useState<number | null>(null);
  const thumb = getThumb(scroll);

  const toTop = (clientY: number): number => {
    const track = trackRef.current!.getBoundingClientRect();
    const top = ((clientY - grabOffsetRef.current - track.top) / track.height) * 100;
    return Math.min(100 - thumb.height, Math.max(0, top));
  };

  const drag = (clientY: number) => {
    const top = toTop(clientY);
    setDragTop(top);
    onScrollTo(positionForThumbTop(top, scroll));
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label={t('scrollHandle')}
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={scroll.history}
      aria-valuenow={scroll.history - scroll.position}
      tabIndex={-1}
      className="pointer-events-auto relative min-h-0 w-3 flex-1 touch-none"
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const track = e.currentTarget.getBoundingClientRect();
        const thumbTop = track.top + (thumb.top / 100) * track.height;
        const thumbHeight = (thumb.height / 100) * track.height;
        const isOnThumb = e.clientY >= thumbTop && e.clientY <= thumbTop + thumbHeight;
        grabOffsetRef.current = isOnThumb ? e.clientY - thumbTop : thumbHeight / 2;
        if (isOnThumb) setDragTop(thumb.top);
        else drag(e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragTop !== null) drag(e.clientY);
      }}
      onLostPointerCapture={() => setDragTop(null)}
    >
      <div
        data-scroll-thumb
        className={cn('absolute right-0.5 w-2 rounded-full bg-muted-foreground/50 hover:bg-muted-foreground', dragTop !== null && 'bg-muted-foreground')}
        style={{ top: `${dragTop ?? thumb.top}%`, height: `${thumb.height}%` }}
      />
    </div>
  );
};

/** For programs that scroll by themselves: the further it is pulled from its place, the faster it turns the wheel. */
const PullHandle = ({ sendStdin, getSize }: Pick<ITerminalScrollHandleProps, 'sendStdin' | 'getSize'>) => {
  const t = useTranslations('terminal');
  const startYRef = useRef(0);
  const pullRef = useRef(0);
  const [pull, setPull] = useState<number | null>(null);
  const isPulled = pull !== null;

  useEffect(() => {
    if (!isPulled) return;
    const timer = setInterval(() => {
      if (Math.abs(pullRef.current) < 4) return;
      const { cols, rows } = getSize();
      sendStdin(wheelForPull(pullRef.current, cols, rows));
    }, PULL_INTERVAL_MS);
    const stop = () => setPull(null);
    window.addEventListener('blur', stop);
    return () => {
      clearInterval(timer);
      window.removeEventListener('blur', stop);
    };
  }, [isPulled, sendStdin, getSize]);

  return (
    <div className="relative flex min-h-0 w-5 flex-1 items-center">
      <button
        type="button"
        data-scroll-pull
        className="pointer-events-auto flex h-14 w-5 cursor-ns-resize touch-none items-center justify-center rounded border border-border bg-background/90 text-muted-foreground hover:text-foreground"
        style={{ transform: `translateY(${pull ?? 0}px)`, transition: isPulled ? 'none' : 'transform 150ms ease-out' }}
        aria-label={t('scrollHandle')}
        title={t('scrollHandle')}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          startYRef.current = e.clientY;
          pullRef.current = 0;
          setPull(0);
        }}
        onPointerMove={(e) => {
          if (!isPulled) return;
          pullRef.current = e.clientY - startYRef.current;
          setPull(pullRef.current);
        }}
        onLostPointerCapture={() => setPull(null)}
        onKeyDown={(e) => {
          const direction = PAGE_KEYS[e.key];
          if (!direction) return;
          e.preventDefault();
          const { cols, rows } = getSize();
          sendStdin(wheelForPull(-direction, cols, rows));
        }}
      >
        <ChevronsUpDown className="h-3 w-3" />
      </button>
    </div>
  );
};

const TerminalScrollHandle = ({
  scroll,
  isNearEdge,
  onScrollTo,
  sendStdin,
  getSize,
}: ITerminalScrollHandleProps) => {
  const isScrolledBack = scroll?.mode === 'history' && scroll.position > 0;
  const isVisible = !!scroll && scroll.mode !== 'none' && (isNearEdge || isScrolledBack);

  return (
    <div
      data-scroll-area
      className={cn('absolute inset-y-0 right-0 z-10 flex w-6 flex-col items-end gap-1 py-1 pr-0.5', !isNearEdge && 'pointer-events-none')}
    >
      {isVisible && scroll.mode === 'history' && (
        <>
          <HistoryBar scroll={scroll} onScrollTo={onScrollTo} />
          {isScrolledBack && <JumpButton onClick={() => onScrollTo(0)} />}
        </>
      )}
      {isVisible && scroll.mode !== 'history' && (
        <>
          {scroll.mode === 'claude' && <JumpButton isStart onClick={() => sendStdin(CLAUDE_JUMP.start)} />}
          <PullHandle sendStdin={sendStdin} getSize={getSize} />
          {scroll.mode === 'claude' && <JumpButton onClick={() => sendStdin(CLAUDE_JUMP.latest)} />}
        </>
      )}
    </div>
  );
};

export default TerminalScrollHandle;
