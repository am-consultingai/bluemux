import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TerminalOutputHold } from '@/lib/terminal-output-hold';

let sent: string[];
const create = (holdsAfterFirst = false) => new TerminalOutputHold((data) => { sent.push(data); }, holdsAfterFirst);

beforeEach(() => {
  sent = [];
  vi.useFakeTimers();
});
afterEach(() => { vi.useRealTimers(); });

it('sends the first screen in one piece as soon as it is complete, and then everything at once', () => {
  const output = create();
  vi.advanceTimersByTime(1000);
  output.push('a');
  vi.advanceTimersByTime(15);
  output.push('b');
  vi.advanceTimersByTime(19);
  expect(sent).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(sent).toEqual(['ab']);
  output.push('c');
  expect(sent).toEqual(['ab', 'c']);
});

it('waits 150 ms at most when output never pauses', () => {
  const output = create();
  for (let i = 0; i < 16; i++) {
    output.push(String(i % 10));
    vi.advanceTimersByTime(10);
  }
  expect(sent[0]).toBe('012345678901234');
  expect(sent.join('')).toBe('0123456789012345');
});

it('collects what a program draws late after a size change', () => {
  const output = create(true);
  output.push('old');
  vi.advanceTimersByTime(20);
  for (const part of ['n', 'e', 'w']) {
    vi.advanceTimersByTime(60);
    output.push(part);
  }
  vi.advanceTimersByTime(500);
  expect(sent).toEqual(['old', 'new']);
  output.push('!');
  expect(sent.at(-1)).toBe('!');
});

it('lets the first screen out first, and once, when the size changes meanwhile', () => {
  const output = create();
  output.push('first');
  output.hold();
  vi.advanceTimersByTime(20);
  output.push('redrawn');
  expect(sent).toEqual(['first']);
  vi.advanceTimersByTime(500);
  expect(sent).toEqual(['first', 'redrawn']);
});

it('stays in order when a timer is late', () => {
  const output = create();
  output.push('a');
  vi.advanceTimersByTime(20);
  output.hold();
  output.push('b');
  vi.setSystemTime(Date.now() + 5000);
  output.push('c');
  expect(sent).toEqual(['a']);
  vi.advanceTimersByTime(250);
  expect(sent).toEqual(['a', 'bc']);
});

it('holds on while the size keeps changing', () => {
  const output = create();
  output.push('a');
  vi.advanceTimersByTime(20);
  for (let i = 0; i < 10; i++) {
    output.hold();
    output.push(String(i));
    vi.advanceTimersByTime(100);
  }
  expect(sent.length).toBeLessThanOrEqual(5);
  vi.advanceTimersByTime(500);
  expect(sent.join('')).toBe('a0123456789');
});

it('sends nothing after the connection is gone', () => {
  const output = create();
  output.push('a');
  output.dispose();
  vi.advanceTimersByTime(1000);
  expect(sent).toEqual([]);
  expect(vi.getTimerCount()).toBe(0);
});

it('ends in time when the timer started a few milliseconds before the hold', () => {
  const output = create(true);
  output.push('a');
  vi.advanceTimersByTime(20);
  vi.setSystemTime(Date.now() - 3);
  vi.advanceTimersByTime(500);
  output.push('b');
  expect(sent).toEqual(['a', 'b']);
});
