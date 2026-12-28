import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ warn: vi.fn() }) }));
vi.mock('@/lib/cli-token', () => ({ verifyTokenValue: (token: string) => token === 'cli' }));
process.env.NEXTAUTH_SECRET = 'secret';
const { proxy, config } = await import('@/proxy');
const { signSessionToken, SESSION_COOKIE } = await import('@/lib/auth');

let cookie: string;
beforeEach(async () => { cookie = `${SESSION_COOKIE}=${await signSessionToken()}`; });

const send = async (method: string, path: string, headers: Record<string, string> = {}) =>
  (await proxy(new NextRequest(`http://localhost:28022${path}`, { method, headers: { host: 'localhost:28022', ...headers } }))).status;
const other = { origin: 'http://localhost:3000' };

describe('proxy', () => {
  it('refuses changes from another port, even with our cookie', async () => {
    expect(await send('POST', '/api/tmux/reset', { cookie, ...other })).toBe(403);
    expect(await send('POST', '/api/tmux/reset', { cookie, origin: 'http://localhost:28022' })).toBe(200);
    expect(await send('GET', '/api/layout', { cookie, ...other })).toBe(200);
  });

  it('keeps setup and login reachable without a session, but only from our pages', async () => {
    expect(await send('POST', '/api/auth/login', { origin: 'http://localhost:28022' })).toBe(200);
    expect(await send('POST', '/api/auth/setup', other)).toBe(403);
  });

  it('leaves tools with the CLI token alone, and still asks others for a session', async () => {
    expect(await send('POST', '/api/tmux/reset', { 'x-pmux-token': 'cli', ...other })).toBe(200);
    expect(await send('POST', '/api/tmux/reset')).toBe(401);
  });

  it('runs for the login routes', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    expect(['/api/auth/setup', '/api/tmux/reset', '/'].every((path) => matcher.test(path))).toBe(true);
    expect(matcher.test('/login')).toBe(false);
    expect(matcher.test('/icons/icon.png')).toBe(false);
    expect(['/api/layout/pane/a.png', '/api/uploads/ws/tab/a.png'].every((path) => matcher.test(path))).toBe(true);
    expect(matcher.test('/api/cli/tabs')).toBe(false);
  });
});
