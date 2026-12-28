import { isIP } from 'net';
import { createLogger } from '@/lib/logger';

const log = createLogger('origin');

const MAX_LOGGED = 100;
const DEFAULT_PORTS: Record<string, string> = { 'http:': '80', 'https:': '443' };

type THeader = string | string[] | null | undefined;

export interface IOriginHeaders {
  origin: THeader;
  host: THeader;
  forwardedHost: THeader;
}

interface IAddress {
  name: string;
  /** null when the header doesn't say. */
  port: string | null;
}

const first = (value: THeader): string | null =>
  (Array.isArray(value) ? value[0] : value)?.split(',')[0].trim() || null;

const parseHost = (value: string | null): IAddress | null => {
  const match = value?.toLowerCase().match(/^(\[[0-9a-f:.]+\]|[^:/@\s]+)(?::(\d+))?$/);
  return match ? { name: match[1].replace(/\.$/, ''), port: match[2] ?? null } : null;
};

const parseOrigin = (value: string): IAddress | null => {
  try {
    const { protocol, hostname, port } = new URL(value);
    if (!hostname || !(protocol in DEFAULT_PORTS)) return null;
    return { name: hostname.replace(/\.$/, ''), port: port || DEFAULT_PORTS[protocol] };
  } catch {
    return null;
  }
};

/**
 * Whether a request comes from our own pages, or not from a page at all. The session cookie doesn't tell:
 * browsers send it from every port of the same host. A proxy that passes the host on without its port
 * (nginx's $host) leaves only the names to compare.
 */
export const isSameOrigin = ({ origin, host, forwardedHost }: IOriginHeaders): boolean => {
  const value = first(origin);
  if (!value) return true;
  const from = parseOrigin(value);
  if (!from) return false;
  return [host, forwardedHost].some((header) => {
    const to = parseHost(first(header));
    return !!to && to.name === from.name && (to.port === null || to.port === from.port);
  });
};

/** Before a password exists. A foreign domain can be made to point to this computer, but not to look like these. */
export const isOwnAddress = (host: THeader): boolean => {
  const name = parseHost(first(host))?.name;
  if (!name) return false;
  return name === 'localhost' || name.endsWith('.ts.net') || isIP(name.replace(/^\[|\]$/g, '')) !== 0;
};

const g = globalThis as unknown as { __ptLoggedOrigins?: Set<string> };
if (!g.__ptLoggedOrigins) g.__ptLoggedOrigins = new Set();
const logged = g.__ptLoggedOrigins;

export const logRefusedOrigin = ({ origin, host }: IOriginHeaders): void => {
  const pair = JSON.stringify({ origin: first(origin), host: first(host) });
  if (logged.has(pair) || logged.size >= MAX_LOGGED) return;
  logged.add(pair);
  log.warn(`refused a request from another site: ${pair}. If this is your reverse proxy, let it pass the address on, in nginx: proxy_set_header Host $http_host`);
};
