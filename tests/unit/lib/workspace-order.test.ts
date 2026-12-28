import { describe, expect, it } from 'vitest';
import { findNeighborWorkspace } from '@/lib/workspace-order';
import type { IWorkspace } from '@/types/terminal';

const list = ['a', 'b', 'c', 'd'].map((id, order) => ({ id, name: id, directories: [], order }) as IWorkspace);
const neighbor = (id: string, pending: string[] = []) => findNeighborWorkspace(list, id, new Set(pending))?.id;

describe('findNeighborWorkspace', () => {
  it('prefers the next workspace, then the previous one', () => {
    expect(neighbor('b')).toBe('c');
    expect(neighbor('d')).toBe('c');
  });

  it('skips workspaces that are being closed too', () => {
    expect(neighbor('b', ['c'])).toBe('d');
    expect(neighbor('c', ['d', 'b'])).toBe('a');
  });

  it('finds nothing when all others are being closed', () => {
    expect(neighbor('a', ['b', 'c', 'd'])).toBeUndefined();
  });
});
