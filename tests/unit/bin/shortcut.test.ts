import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const { buildLauncher, buildUninstaller } = await import('../../../bin/shortcut.js');

let root: string;
const local = () => path.join(root, 'Local');
const folder = () => path.join(local(), 'bluemux');
const link = () => path.join(root, 'Programs/bluemux.lnk');
const calls = () => fs.readFileSync(path.join(root, 'calls'), 'utf-8');
const launcher = () => fs.readFileSync(path.join(folder(), 'launch.vbs')).toString('utf16le');

/** PowerShell and wslpath are stand-ins, so nothing reaches Windows. */
const shortcut = (action: string, env: Record<string, string> = {}) => {
  const result = spawnSync(process.execPath, [path.resolve('bin/bluemux.js'), 'shortcut', action], {
    encoding: 'utf-8',
    env: { HOME: path.join(root, 'home'), PATH: `${root}/bin`, WSL_DISTRO_NAME: 'Ubuntu-24.04', NO_UPDATE_NOTIFIER: '1', NODE_ENV: 'test', ...env },
  });
  return { code: result.status, out: result.stdout + result.stderr };
};

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-shortcut-')));
  for (const dir of ['bin', 'home', 'Local', 'Programs']) fs.mkdirSync(path.join(root, dir));
  fs.symlinkSync('/bin/sh', path.join(root, 'bin/sh'));
  const standIn = (name: string, body: string) => fs.writeFileSync(path.join(root, 'bin', name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  standIn('powershell.exe', `printf '%s\\n' "$3" >> '${root}/calls'
case "$3" in *"GetFolderPath('LocalApplicationData')") echo local;; *"GetFolderPath('Programs')") echo programs;; *CreateShortcut*) : > '${root}/Programs/bluemux.lnk';; esac`);
  standIn('wslpath', `case "$1 $2" in '-u local') echo '${root}/Local';; '-u programs') echo '${root}/Programs';; *) printf '%s\\n' "W:$2";; esac`);
});

afterEach(() => { fs.rmSync(root, { recursive: true, force: true }); });

describe('install', () => {
  it('adds the entry, and uninstall takes all of it away', () => {
    expect(shortcut('install')).toMatchObject({ code: 0 });
    expect(fs.readdirSync(folder()).sort()).toEqual(['bluemux.ico', 'launch.vbs', 'uninstall.vbs']);
    expect(launcher()).toContain('wsl.exe -d Ubuntu-24.04 -u ');
    expect(launcher()).toContain('http://localhost:28022');
    expect(calls()).toMatch(/DisplayName = 'bluemux'[^]*UninstallString[^]*uninstall\.vbs/);
    expect(shortcut('status').out).toContain('is in the Windows Start menu');
    expect(shortcut('install')).toMatchObject({ code: 0 });

    expect(shortcut('uninstall')).toMatchObject({ code: 0 });
    expect([fs.existsSync(folder()), fs.existsSync(link())]).toEqual([false, false]);
    expect(calls()).toContain('Remove-Item');
    expect(shortcut('uninstall').out).toContain('Not installed');
  });

  it('opens the port that the service has', () => {
    const unit = path.join(root, 'home/.config/systemd/user/bluemux.service');
    fs.mkdirSync(path.dirname(unit), { recursive: true });
    fs.writeFileSync(unit, 'Environment="PORT=9000"\n');
    shortcut('install');
    expect(launcher()).toContain('http://localhost:9000');
    expect(shortcut('install', { PORT: '1 & calc' })).toMatchObject({ code: 1 });
  });

  it.each(['launch.vbs', 'uninstall.vbs'])('never changes a %s of others', (name) => {
    fs.mkdirSync(folder());
    fs.writeFileSync(path.join(folder(), name), 'mine');
    expect(shortcut('install')).toMatchObject({ code: 1, out: expect.stringContaining('not written by bluemux') });
    shortcut('uninstall');
    expect(fs.readFileSync(path.join(folder(), name), 'utf-8')).toBe('mine');
  });

  it('leaves an entry of the same name alone', () => {
    fs.writeFileSync(link(), 'mine');
    expect(shortcut('install')).toMatchObject({ code: 1 });
    expect(fs.readFileSync(link(), 'utf-8')).toBe('mine');
  });
});

it('writes scripts with Windows line ends and balanced quotes', () => {
  for (const script of [buildLauncher({ distro: 'Ubuntu', user: 'me', uid: 1000, port: '28022' }), buildUninstaller()]) {
    expect(script.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    for (const line of script.split('\r\n').filter((text: string) => !text.startsWith("'"))) expect((line.match(/"/g) ?? []).length % 2).toBe(0);
  }
});
