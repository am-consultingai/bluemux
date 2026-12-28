import type { IncomingHttpHeaders } from 'http';

export type TSignIn = 'password' | 'none-here';

/** Tells the inner server that a request comes from this computer. It sees every request as local. */
export const LOCAL_HEADER = 'x-pmux-local';
/** In the address after signing in, so that a browser that blocks cookies isn't sent around forever. */
export const SIGNED_IN_PARAM = 'signed-in';

const OWN_NAMES = new Set(['localhost', '127.0.0.1', '[::1]']);
const PROXY_HEADERS = /^(?:forwarded|via|x-real-ip|x-forwarded-.*|tailscale-.*|cf-.*|ngrok-.*)$/;

const isLoopback = (address: string | undefined): boolean => {
  const plain = address?.replace(/^::ffff:/i, '') ?? '';
  return plain === '::1' || /^127(?:\.\d{1,3}){3}$/.test(plain);
};

export const hasProxyHeader = (headers: IncomingHttpHeaders): boolean =>
  Object.keys(headers).some((name) => PROXY_HEADERS.test(name));

/**
 * Whether a request comes from a browser on this computer. Behind a tunnel or a proxy on this computer everything here
 * except the address can be made up by the other side, which is why the setting warns of them.
 */
export const isFromThisComputer = (
  { remoteAddress, headers }: { remoteAddress: string | undefined; headers: IncomingHttpHeaders },
  port: number | undefined,
): boolean => {
  const host = headers.host?.toLowerCase().match(/^(\[[0-9a-f:]+\]|[^:]+)(?::(\d+))?$/);
  return isLoopback(remoteAddress)
    && !!host && OWN_NAMES.has(host[1]) && Number(host[2] ?? 80) === port
    && !hasProxyHeader(headers);
};

/** A page opened in a window or tab, not a call from a script and not a picture. */
export const isPageRequest = (method: string | undefined, url: string | undefined, headers: IncomingHttpHeaders): boolean => {
  const path = url?.split('?')[0] ?? '';
  const destination = headers['sec-fetch-dest'];
  return method === 'GET'
    && !/^\/+(?:api|_next)(?:\/|$)/.test(path)
    && (destination === undefined ? !!headers.accept?.includes('text/html') : destination === 'document');
};

export const isLoginPage = (url: string | undefined): boolean => /^\/(?:[a-zA-Z-]{2,5}\/)?login\/?(?:\?|$)/.test(url ?? '');

/** Where to go after signing in, or null if the browser has just been there and came back without its cookie. */
export const getSignedInUrl = (url: string | undefined): string | null => {
  const { pathname, searchParams } = new URL((url ?? '/').replace(/^[/\\]+/, '/'), 'http://localhost');
  if (searchParams.has(SIGNED_IN_PARAM)) return null;
  searchParams.set(SIGNED_IN_PARAM, '1');
  const target = isLoginPage(pathname) ? '/' : pathname;
  // Two slashes at the start would lead to another site
  return `${target.replace(/^\/+/, '/')}?${searchParams}`;
};

/** In the environment, because the outer and the inner server don't share modules. */
export const setSignIn = (signIn: TSignIn | undefined): void => {
  process.env.__PMUX_SIGN_IN = signIn ?? 'password';
};

export const isPasswordless = (): boolean => process.env.__PMUX_SIGN_IN === 'none-here';

// Not in the environment, which the programs started by bluemux can read
const g = globalThis as unknown as { __ptLocalToken?: string };

export const setLocalToken = (token: string): void => {
  g.__ptLocalToken = token;
};

export const getLocalToken = (): string | undefined => g.__ptLocalToken;

export const isMarkedLocal = (headers: IncomingHttpHeaders): boolean => {
  const token = getLocalToken();
  return !!token && headers[LOCAL_HEADER] === token;
};
