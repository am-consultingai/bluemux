type TWarn = (message: string, details: Record<string, unknown>) => void;

const g = globalThis as unknown as { __ptStatsWarn?: TWarn };

/**
 * Code that runs in the stats worker reports through this instead of the logger, whose log-rotation threads
 * must not run twice on the same file. The server and the worker each install their own reporter.
 */
export const setStatsWarningReporter = (warn: TWarn): void => {
  g.__ptStatsWarn = warn;
};

export const reportStatsWarning: TWarn = (message, details) => {
  (g.__ptStatsWarn ?? console.warn)(message, details);
};
