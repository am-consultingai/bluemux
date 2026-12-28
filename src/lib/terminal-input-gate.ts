interface IInputGate {
  /** When the user last pressed a key in a terminal, by tmux session. */
  lastKeyAt: Map<string, number>;
  /** What came in while the terminal was held. */
  held: Map<string, (() => void)[]>;
  /** Called once, at the next key. */
  waiting: Map<string, () => void>;
  /** The end of the line of those that type into a terminal without a page. */
  turns: Map<string, Promise<unknown>>;
}

const g = globalThis as unknown as { __ptInputGate?: IInputGate };
if (!g.__ptInputGate) g.__ptInputGate = { lastKeyAt: new Map(), held: new Map(), waiting: new Map(), turns: new Map() };
const gate = g.__ptInputGate;

// The mouse, and the window getting or losing the focus
const NOT_A_KEY = /^(?:\x1b\[(?:<[\d;]+[Mm]|[IO]))+$/;

const noteInput = (tmuxSession: string): void => {
  gate.lastKeyAt.set(tmuxSession, Date.now());
  const callback = gate.waiting.get(tmuxSession);
  gate.waiting.delete(tmuxSession);
  callback?.();
};

/** All input from pages goes through here, so that it can be held for a moment. */
export const passInput = (tmuxSession: string, data: string, write: () => void): void => {
  const held = gate.held.get(tmuxSession);
  if (held) held.push(write);
  else write();

  if (!NOT_A_KEY.test(data)) noteInput(tmuxSession);
};

/** One after another, so that two texts never end up in one line. */
export const takeTurn = <T>(tmuxSession: string, type: () => Promise<T>): Promise<T> => {
  const turn = (gate.turns.get(tmuxSession) ?? Promise.resolve()).then(type);
  const end = turn.catch(() => {}).then(() => {
    if (gate.turns.get(tmuxSession) === end) gate.turns.delete(tmuxSession);
  });
  gate.turns.set(tmuxSession, end);
  return turn;
};

/** Input that the server types for the user, from the CLI or a button. */
export const giveToTerminal = (tmuxSession: string, type: () => Promise<void>): Promise<void> =>
  takeTurn(tmuxSession, async () => {
    noteInput(tmuxSession);
    try {
      await type();
    } finally {
      noteInput(tmuxSession);
    }
  });

export const getLastKeyAt = (tmuxSession: string): number => gate.lastKeyAt.get(tmuxSession) ?? 0;

export const onNextKey = (tmuxSession: string, callback: () => void): void => {
  gate.waiting.set(tmuxSession, callback);
};

/** Runs something that types into a terminal, with nothing the user types getting in between. */
export const withInputHeld = async <T>(tmuxSession: string, type: () => Promise<T>): Promise<T> => {
  gate.held.set(tmuxSession, []);
  try {
    return await type();
  } finally {
    const held = gate.held.get(tmuxSession) ?? [];
    gate.held.delete(tmuxSession);
    for (const write of held) write();
  }
};
