import { describe, expect, it } from 'vitest';
import { decodeMessage, decodeScrollState, encodeScrollState, encodeScrollTo, MSG_SCROLL } from '@/lib/terminal-protocol';
import { MAX_POSITION, getThumb, parseScroll, positionForThumbTop, wheelForPull } from '@/lib/terminal-scroll';

const history = (position: number) => ({ mode: 'history', position, history: 300, rows: 100 }) as const;

describe('who scrolls', () => {
  it.each([
    ['0|0||477|24|bash\n', { mode: 'history', position: 0, history: 477, rows: 24 }],
    ['0|0|100|477|24|bash', { mode: 'history', position: 100, history: 477, rows: 24 }],
    ['0|0||0|24|bash', { mode: 'none', position: 0, history: 0, rows: 24 }],
    ['1|1||0|32|claude', { mode: 'claude', position: 0, history: 0, rows: 32 }],
    ['1|1||80|32|vim', { mode: 'program', position: 0, history: 80, rows: 32 }],
    ['1|1||80|32|bash', { mode: 'none', position: 0, history: 80, rows: 32 }],
    ['1|0||80|32|less', { mode: 'none', position: 0, history: 80, rows: 32 }],
  ])('%s', (output, expected) => {
    expect(parseScroll(output)).toEqual(expected);
  });
});

describe('the thumb', () => {
  it('is at the bottom with the newest lines, and at the top with the first', () => {
    expect(getThumb(history(0))).toEqual({ top: 75, height: 25 });
    expect(getThumb(history(300))).toEqual({ top: 0, height: 25 });
    expect(getThumb({ ...history(0), history: 100_000 }).height).toBe(6);
  });

  it('leads back to its position', () => {
    for (const position of [0, 75, 150, 299]) {
      expect(positionForThumbTop(getThumb(history(position)).top, history(0))).toBe(position);
    }
    expect(positionForThumbTop(0, history(0))).toBe(MAX_POSITION);
    expect(positionForThumbTop(100, history(0))).toBe(0);
  });
});

it('turns the wheel faster the further it is pulled', () => {
  expect(wheelForPull(-10, 80, 24)).toBe('\x1b[<64;40;12M');
  expect(wheelForPull(30, 80, 24)).toBe('\x1b[<65;40;12M'.repeat(2));
  expect(wheelForPull(9999, 80, 24)).toBe('\x1b[<65;40;12M'.repeat(6));
});

it('sends positions over the wire', () => {
  const state = history(12);
  const { type, payload } = decodeMessage(encodeScrollState(state).buffer as ArrayBuffer);
  expect(type).toBe(MSG_SCROLL);
  expect(decodeScrollState(payload)).toEqual(state);
  expect(new DataView(encodeScrollTo(MAX_POSITION)).getUint32(1)).toBe(MAX_POSITION);
});
