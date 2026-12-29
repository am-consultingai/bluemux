import { describe, expect, it } from 'vitest';
import {
  closeSide,
  moveToSide,
  removeFromSides,
  replaceInSides,
  restoreSides,
  selectInSides,
  type IWorkspaceSides,
} from '@/lib/workspace-sides';
import type { IWorkspace } from '@/types/terminal';

const workspaces = ['a', 'b', 'c'].map((id) => ({ id, name: id, directories: [] })) as unknown as IWorkspace[];
const single = (left: string): IWorkspaceSides => ({ left, right: null, inUse: 'left' });
const split = (left: string, right: string, inUse: 'left' | 'right' = 'left'): IWorkspaceSides => ({ left, right, inUse });

describe('moving a workspace to a side', () => {
  it.each([
    ['one that is not open goes next to the open one', single('a'), 'b', 'right', split('a', 'b', 'right')],
    ['also to the left', single('a'), 'b', 'left', split('b', 'a', 'left')],
    ['the only open one leaves its place to its neighbour', single('a'), 'a', 'right', split('b', 'a', 'right')],
    ['the last one leaves it to the previous', single('c'), 'c', 'right', split('b', 'c', 'right')],
    ['one that is not open replaces what is there', split('a', 'b'), 'c', 'right', split('a', 'c', 'right')],
    ['one from the other side swaps', split('a', 'b'), 'a', 'right', split('b', 'a', 'right')],
    ['one from the other side swaps back', split('a', 'b'), 'b', 'left', split('b', 'a', 'left')],
    ['one that is there already is only used', split('a', 'b'), 'b', 'right', split('a', 'b', 'right')],
  ] as const)('%s', (_name, sides, id, side, expected) => {
    expect(moveToSide(sides, id, side, workspaces)).toEqual(expected);
  });

  it('needs a second workspace', () => {
    expect(moveToSide(single('a'), 'a', 'right', workspaces.slice(0, 1))).toBeNull();
  });
});

describe('the workspaces on the screen', () => {
  it('selects a visible one where it is, and opens others on the side in use', () => {
    expect(selectInSides(split('a', 'b'), 'b')).toEqual(split('a', 'b', 'right'));
    expect(selectInSides(split('a', 'b', 'right'), 'c')).toEqual(split('a', 'c', 'right'));
    expect(selectInSides(single('a'), 'b')).toEqual(single('b'));
  });

  it('closes a side and keeps the other', () => {
    expect(closeSide(split('a', 'b', 'right'), 'left')).toEqual(single('b'));
    expect(closeSide(split('a', 'b'), 'right')).toEqual(single('a'));
    expect(closeSide(single('a'), 'left')).toEqual(single('a'));
  });

  it('puts another one in the place of a workspace, whichever side is in use', () => {
    expect(replaceInSides(split('c', 'b', 'right'), 'c', 'a')).toEqual(split('a', 'b', 'right'));
    expect(replaceInSides(split('a', 'b'), 'c', 'a')).toBeNull();
    expect(replaceInSides(split('c', 'a'), 'c', 'a')).toBeNull();
  });

  it('drops a deleted one', () => {
    expect(removeFromSides(split('a', 'b'), 'a', 'c')).toEqual(single('b'));
    expect(removeFromSides(single('a'), 'a', 'b')).toEqual(single('b'));
    const sides = split('a', 'b');
    expect(removeFromSides(sides, 'c', 'a')).toBe(sides);
  });

  it.each([
    ['a split', split('a', 'b', 'right'), split('a', 'b', 'right')],
    ['one side is gone', split('x', 'b', 'right'), single('b')],
    ['twice the same', split('a', 'a'), single('a')],
    ['nothing', null, single('c')],
    ['nonsense', { left: 5, right: {} }, single('c')],
    ['everything is gone', split('x', 'y'), single('c')],
  ])('restores from %s', (_name, saved, expected) => {
    expect(restoreSides(saved, ['a', 'b', 'c'], 'c')).toEqual(expected);
  });
});
