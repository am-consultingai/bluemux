import { findNeighborWorkspace } from '@/lib/workspace-order';
import type { IWorkspace } from '@/types/terminal';

export type TSide = 'left' | 'right';

/** The workspaces on the screen. Without a split there is only a left one. The same one is never on both sides. */
export interface IWorkspaceSides {
  left: string | null;
  right: string | null;
  inUse: TSide;
}

export const NO_SIDES: IWorkspaceSides = { left: null, right: null, inUse: 'left' };

const NOTHING_PENDING: Set<string> = new Set();

const only = (workspaceId: string | null): IWorkspaceSides => ({ left: workspaceId, right: null, inUse: 'left' });

export const otherSide = (side: TSide): TSide => (side === 'left' ? 'right' : 'left');

export const isSplit = (sides: IWorkspaceSides): boolean => sides.right !== null;

export const getSideOf = (sides: IWorkspaceSides, workspaceId: string): TSide | null => {
  if (sides.left === workspaceId) return 'left';
  return sides.right === workspaceId ? 'right' : null;
};

export const getVisibleIds = (sides: IWorkspaceSides): string[] =>
  [sides.left, sides.right].filter((id): id is string => id !== null);

/** Uses the workspace where it is already shown, otherwise opens it on the side in use. */
export const selectInSides = (sides: IWorkspaceSides, workspaceId: string): IWorkspaceSides => {
  const side = getSideOf(sides, workspaceId);
  return side ? { ...sides, inUse: side } : { ...sides, [sides.inUse]: workspaceId };
};

/** Null if there is nothing to show on the other side. */
export const moveToSide = (
  sides: IWorkspaceSides,
  workspaceId: string,
  side: TSide,
  workspaces: IWorkspace[],
): IWorkspaceSides | null => {
  if (isSplit(sides) && sides[side] === workspaceId) return { ...sides, inUse: side };

  let remaining: string | null | undefined;
  if (getSideOf(sides, workspaceId) === null) remaining = isSplit(sides) ? sides[otherSide(side)] : sides.left;
  else remaining = isSplit(sides) ? sides[side] : findNeighborWorkspace(workspaces, workspaceId, NOTHING_PENDING)?.id;
  if (!remaining) return null;

  return side === 'left'
    ? { left: workspaceId, right: remaining, inUse: side }
    : { left: remaining, right: workspaceId, inUse: side };
};

export const closeSide = (sides: IWorkspaceSides, side: TSide): IWorkspaceSides =>
  isSplit(sides) ? only(sides[otherSide(side)]) : sides;

/** After a workspace is gone. Without a split, its neighbour takes its place. */
export const removeFromSides = (
  sides: IWorkspaceSides,
  workspaceId: string,
  neighborId: string | null,
): IWorkspaceSides => {
  const side = getSideOf(sides, workspaceId);
  if (!side) return sides;
  return isSplit(sides) ? closeSide(sides, side) : only(neighborId);
};

/** On the side where it is, also if the other one is in use by now. Null if there is nothing to do. */
export const replaceInSides = (sides: IWorkspaceSides, workspaceId: string, nextId: string): IWorkspaceSides | null => {
  const side = getSideOf(sides, workspaceId);
  return side && !getSideOf(sides, nextId) ? { ...sides, [side]: nextId } : null;
};

/** Keeps of a saved state what still exists. */
export const restoreSides = (saved: unknown, workspaceIds: string[], fallbackId: string | null): IWorkspaceSides => {
  const { left, right, inUse } = (saved ?? {}) as Partial<Record<keyof IWorkspaceSides, unknown>>;
  const existing = (id: unknown): string | null => (typeof id === 'string' && workspaceIds.includes(id) ? id : null);
  const leftId = existing(left);
  const rightId = existing(right);
  if (!leftId || !rightId || leftId === rightId) return only(leftId ?? rightId ?? fallbackId);
  return { left: leftId, right: rightId, inUse: inUse === 'right' ? 'right' : 'left' };
};
