/** `javascript:` and similar addresses would run in our own origin, with access to the terminals. */
export const isWebUrl = (value: string): boolean => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** For addresses to go to that come from the address bar, where any site can put them. */
export const toOwnUrl = (value: unknown, origin: string): string => {
  try {
    const url = new URL(typeof value === 'string' ? value : '/', origin);
    return url.origin === origin ? url.href : '/';
  } catch {
    return '/';
  }
};
