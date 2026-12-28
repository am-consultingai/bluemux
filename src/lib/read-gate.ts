const READ_TIMEOUT_MS = 2_000;

interface IReadGate {
  active: Promise<unknown> | null;
  isHanging: boolean;
}

const g = globalThis as unknown as { __ptReadGates?: Map<string, IReadGate> };
if (!g.__ptReadGates) g.__ptReadGates = new Map();
const gates = g.__ptReadGates;

/**
 * One read at a time, and none while one hangs: a read on a dead network drive can't be cancelled, and Node has only
 * four threads for files. A few of them would keep the server from saving anything.
 */
export const createReadGate = (name: string) => {
  const gate = gates.get(name) ?? { active: null, isHanging: false };
  gates.set(name, gate);

  return async <T>(read: () => Promise<T>, fallback: T): Promise<T> => {
    while (gate.active) {
      if (gate.isHanging) return fallback;
      await gate.active;
    }

    let giveUp: (value: T) => void;
    const timeout = new Promise<T>((resolve) => { giveUp = resolve; });
    const timer = setTimeout(() => {
      gate.isHanging = true;
      giveUp(fallback);
    }, READ_TIMEOUT_MS);
    const result = read().catch(() => fallback);
    const done = result.then(() => {
      clearTimeout(timer);
      gate.active = null;
      gate.isHanging = false;
    });
    gate.active = Promise.race([done, timeout]);
    return Promise.race([result, timeout]);
  };
};
