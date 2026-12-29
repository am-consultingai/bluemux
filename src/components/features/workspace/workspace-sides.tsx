import { useRef, useState, type MutableRefObject } from 'react';
import useWorkspaceStore from '@/hooks/use-workspace-store';
import WorkspaceSide from '@/components/features/workspace/workspace-side';
import { getSideOf, getVisibleIds, isSplit } from '@/lib/workspace-sides';

const WIDTH_KEY = 'ws-left-width';
const DEFAULT_LEFT_PERCENT = 50;
const MIN_LEFT_PERCENT = 20;
const KEY_STEP_PERCENT = 5;

const clampPercent = (value: number) => Math.min(100 - MIN_LEFT_PERCENT, Math.max(MIN_LEFT_PERCENT, value));

const readLeftPercent = (): number => {
  try {
    const stored = Number(sessionStorage.getItem(WIDTH_KEY));
    return stored ? clampPercent(stored) : DEFAULT_LEFT_PERCENT;
  } catch {
    return DEFAULT_LEFT_PERCENT;
  }
};

const saveLeftPercent = (value: number) => {
  try {
    sessionStorage.setItem(WIDTH_KEY, String(value));
  } catch { /* */ }
};

interface IWorkspaceSidesProps {
  equalizeRef: MutableRefObject<(() => void) | null>;
  onFetchError: (workspaceId: string) => void;
}

const WorkspaceSides = ({ equalizeRef, onFetchError }: IWorkspaceSidesProps) => {
  const sides = useWorkspaceStore((s) => s.sides);
  const containerRef = useRef<HTMLDivElement>(null);
  const [leftPercent, setLeftPercent] = useState(readLeftPercent);
  const [isDragging, setIsDragging] = useState(false);
  const hasSplit = isSplit(sides);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !containerRef.current) return;
    const { left, width } = containerRef.current.getBoundingClientRect();
    setLeftPercent(clampPercent(((e.clientX - left) / width) * 100));
  };

  const handleDragEnd = () => {
    setIsDragging(false);
    saveLeftPercent(leftPercent);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = clampPercent(leftPercent + (e.key === 'ArrowLeft' ? -KEY_STEP_PERCENT : KEY_STEP_PERCENT));
    setLeftPercent(next);
    saveLeftPercent(next);
  };

  return (
    <div ref={containerRef} className="flex h-full w-full min-w-0">
      {/* In a fixed order, and placed with CSS: moving the elements would reload the web pages in them */}
      {getVisibleIds(sides).sort().map((workspaceId) => {
        const side = getSideOf(sides, workspaceId)!;
        return (
          <div
            key={workspaceId}
            className="h-full min-w-0"
            style={{
              order: side === 'left' ? 0 : 2,
              flex: hasSplit && side === 'left' ? `0 0 ${leftPercent}%` : '1 1 0%',
              pointerEvents: isDragging ? 'none' : undefined,
            }}
          >
            <WorkspaceSide
              workspaceId={workspaceId}
              side={side}
              isSplit={hasSplit}
              isInUse={sides.inUse === side}
              equalizeRef={equalizeRef}
              onFetchError={onFetchError}
            />
          </div>
        );
      })}
      {hasSplit && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-valuenow={Math.round(leftPercent)}
          aria-valuemin={MIN_LEFT_PERCENT}
          aria-valuemax={100 - MIN_LEFT_PERCENT}
          tabIndex={0}
          data-side-divider
          className="relative z-10 w-1 shrink-0 cursor-col-resize touch-none bg-border transition-colors duration-100 hover:bg-muted-foreground/50 focus-visible:bg-muted-foreground active:bg-muted-foreground"
          style={{ order: 1 }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setIsDragging(true);
          }}
          onPointerMove={handlePointerMove}
          onLostPointerCapture={handleDragEnd}
          onKeyDown={handleKeyDown}
        />
      )}
    </div>
  );
};

export default WorkspaceSides;
