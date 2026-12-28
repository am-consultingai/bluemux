import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getProcessCwds } from '@/lib/process-utils';

let dir: string;
let child: ReturnType<typeof spawn>;

beforeEach(async () => {
  dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-שלום-')));
  child = spawn('sleep', ['30'], { cwd: dir });
  await new Promise((resolve) => child.once('spawn', resolve));
});

afterEach(() => {
  child.kill();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('getProcessCwds', () => {
  it('finds the folders of the processes that exist', async () => {
    expect(await getProcessCwds([child.pid!, 0, 999_999_999])).toEqual(new Map([[child.pid, dir]]));
  });

  it('leaves out a folder that was removed', async () => {
    fs.rmSync(dir, { recursive: true });
    expect((await getProcessCwds([child.pid!])).size).toBe(0);
  });
});
