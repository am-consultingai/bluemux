const QUIET_MS = 20;
const FIRST_MAX_MS = 150;
const HOLD_MS = 500;
const HOLD_FLUSH_MS = 250;
/** Timers can fire a little early, and another round would hold up typing. */
const TIMER_SLACK_MS = 20;

/**
 * Collects terminal output for a moment, so that a screen drawn in many parts doesn't flicker: the first one after
 * connecting, and those after a size change, when tmux and the program draw several times in a row.
 */
export class TerminalOutputHold {
  private state: 'first' | 'holding' | 'open' = 'first';
  private buffer = '';
  private heldUntil = 0;
  private quietTimer: ReturnType<typeof setTimeout> | null = null;
  private maxTimer: ReturnType<typeof setTimeout> | null = null;
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly send: (data: string) => void, private holdsAfterFirst: boolean) {}

  push(data: string): void {
    if (this.state === 'open') {
      this.send(data);
      return;
    }
    this.buffer += data;
    if (this.state !== 'first') return;
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = setTimeout(() => this.endFirst(), QUIET_MS);
    this.maxTimer ??= setTimeout(() => this.endFirst(), FIRST_MAX_MS);
  }

  /** To be called when the size changes. */
  hold(): void {
    if (this.state === 'first') {
      this.holdsAfterFirst = true;
      return;
    }
    this.state = 'holding';
    this.heldUntil = Date.now() + HOLD_MS;
    this.flushTimer ??= setInterval(() => {
      this.flush();
      if (Date.now() >= this.heldUntil - TIMER_SLACK_MS) this.open();
    }, HOLD_FLUSH_MS);
  }

  dispose(): void {
    this.buffer = '';
    this.open();
  }

  private endFirst(): void {
    this.flush();
    this.open();
    if (this.holdsAfterFirst) this.hold();
  }

  private flush(): void {
    const data = this.buffer;
    this.buffer = '';
    if (data) this.send(data);
  }

  private open(): void {
    this.state = 'open';
    if (this.quietTimer) clearTimeout(this.quietTimer);
    if (this.maxTimer) clearTimeout(this.maxTimer);
    if (this.flushTimer) clearInterval(this.flushTimer);
    this.quietTimer = null;
    this.maxTimer = null;
    this.flushTimer = null;
  }
}
