export interface IContextUsage {
  tokens: number;
  /** What the model can hold. */
  window: number;
  /** Where Claude compacts by itself, if the user's settings put that below the window. */
  compactsAt?: number;
}

export interface ISessionUsage {
  /** New input and what was written to the cache; plain input alone is next to nothing. */
  input: number;
  cacheRead: number;
  output: number;
}
