import { createServer, type Server } from 'net';
import { afterEach, describe, expect, it } from 'vitest';
import { assertPortFree, listenOn, PortInUseError } from '@/lib/listen';

const HOST = '127.0.0.1';
const servers: Server[] = [];

const open = async (port: number): Promise<number> => {
  const server = createServer();
  servers.push(server);
  return listenOn(server, port, HOST);
};

afterEach(() => {
  servers.splice(0).forEach((s) => s.close());
});

describe('listenOn', () => {
  it('returns the real port when any port is allowed', async () => {
    expect(await open(0)).toBeGreaterThan(0);
  });

  it('rejects instead of moving to another port', async () => {
    const port = await open(0);
    await expect(open(port)).rejects.toMatchObject({ port, constructor: PortInUseError });
  });
});

describe('assertPortFree', () => {
  it('rejects a taken port', async () => {
    const port = await open(0);
    await expect(assertPortFree(port, HOST)).rejects.toBeInstanceOf(PortInUseError);
  });

  it('leaves a free port usable', async () => {
    const port = await open(0);
    await new Promise<void>((resolve) => servers.pop()!.close(() => resolve()));
    await assertPortFree(port, HOST);
    expect(await open(port)).toBe(port);
  });

  it('skips the check when any port is allowed', async () => {
    await expect(assertPortFree(0, HOST)).resolves.toBeUndefined();
  });
});
