import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getProcessIdentity } from '@/lib/process-utils';

const { buildAgent, buildStartupScript, buildUnit, readUnitPaths } = await import('../../../bin/service.js');

let root: string;
let home: string;
let startup: string;

const unitFile = () => path.join(home, '.config/systemd/user/bluemux.service');
const calls = () => fs.readFileSync(path.join(root, 'calls'), 'utf-8').trim().split('\n');
const standIn = (name: string, body: string) =>
  fs.writeFileSync(path.join(root, 'bin', name), `#!/bin/sh\necho "${name} $*" >> '${root}/calls'\n${body}\n`, { mode: 0o755 });
const flag = (name: string, value?: boolean) => {
  const file = path.join(root, name);
  if (value) fs.writeFileSync(file, '');
  return file;
};

/** Everything the command calls is a stand-in, so nothing reaches this computer's systemd or Windows. */
const service = (action: string, { app = 'app', env = {} }: { app?: string; env?: Record<string, string> } = {}) => {
  const result = spawnSync(process.execPath, [path.join(root, app, 'bin/bluemux.js'), 'service', action], {
    encoding: 'utf-8',
    env: { HOME: home, PATH: `${root}/bin`, NO_UPDATE_NOTIFIER: '1', NODE_ENV: 'test', ...env },
  });
  return { code: result.status, out: result.stdout + result.stderr };
};
const wsl = { env: { WSL_DISTRO_NAME: 'Ubuntu' } };

const makeApp = (name: string) => {
  const dir = path.join(root, name);
  fs.mkdirSync(path.join(dir, 'bin'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'dist'));
  fs.writeFileSync(path.join(dir, 'dist/server.js'), '');
  fs.writeFileSync(path.join(dir, 'package.json'), '{}');
  for (const file of ['bluemux.js', 'service.js', 'host.js']) fs.copyFileSync(path.join(process.cwd(), 'bin', file), path.join(dir, 'bin', file));
};

beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bluemux-service-')));
  home = path.join(root, 'home');
  startup = path.join(root, 'Startup');
  for (const dir of [home, startup, path.join(root, 'bin')]) fs.mkdirSync(dir);
  makeApp('app');
  standIn('systemctl', `case "$2" in is-active) [ -e '${flag('active')}' ];; is-enabled) echo enabled;; show-environment) [ ! -e '${flag('no-systemd')}' ];; esac`);
  standIn('loginctl', `case "$*" in show-user*) [ -e '${flag('linger')}' ] && echo Linger=yes || echo Linger=no;; *enable-linger*) [ ! -e '${flag('refuse')}' ] && : > '${flag('linger')}';; esac`);
  standIn('powershell.exe', `[ ! -e '${flag('no-powershell')}' ] && echo 'C:\\Startup'`);
  standIn('wslpath', `if [ "$1" = -u ]; then echo '${startup}'; elif [ "$2" != / ]; then echo 'C:\\Startup\\x.vbs'; else [ -e '${flag('wsl')}' ] && printf '%s\\n' '\\\\wsl.localhost\\Debian 12\\'; fi`);
  fs.symlinkSync('/bin/sh', path.join(root, 'bin/sh'));
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe('the unit', () => {
  const unit = (over: object = {}) => buildUnit({ node: '/n/node', script: '/a/bluemux.js', env: {}, ...over });

  it('leaves the terminals running, gives up on a broken install, and does not fight a running server', () => {
    expect(unit()).toMatch(/KillMode=process/);
    expect(unit()).toMatch(/StartLimitIntervalSec=300\nStartLimitBurst=5/);
    const status = fs.readFileSync('src/lib/lock.ts', 'utf-8').match(/ALREADY_RUNNING_STATUS = (\d+)/)![1];
    expect(unit()).toContain(`RestartPreventExitStatus=${status}\n`);
  });

  it('survives any path', () => {
    const paths = { node: '/my node/100%/no$de', script: '/a "b"\\c$d/bluemux.js' };
    const text = unit(paths);
    expect(text).toContain('ExecStart="/my node/100%%/no$de" "/a \\"b\\"\\\\c$$d/bluemux.js"');
    expect(readUnitPaths(text)).toEqual(paths);
  });

  it('takes over PATH, PORT and HOST only', () => {
    expect(unit({ env: { PORT: '9000', HOST: 'localhost', AUTH_PASSWORD: 'x' } }).match(/^Environment=.*/gm)).toEqual(['Environment="PORT=9000"', 'Environment="HOST=localhost"']);
    expect(unit()).not.toContain('Environment=');
  });

  it('opens WSL as the user who installed it', () => {
    expect(buildStartupScript({ distro: 'Ubuntu', user: 'me' })).toContain('"wsl.exe -d ""Ubuntu"" -u ""me"" --exec sleep infinity", 0, False');
  });
});

describe('the launch agent of a Mac', () => {
  it('leaves the terminals running, starts again after a crash, and survives any path', () => {
    const agent = buildAgent({ node: '/my node/<n>&co', script: '/a/bluemux.js', env: { PATH: '/bin', PORT: '9000', AUTH_PASSWORD: 'x' }, log: '/l' });
    expect(agent).toContain('<string>/my node/&lt;n&gt;&amp;co</string><string>/a/bluemux.js</string>');
    expect(agent).toMatch(/AbandonProcessGroup<\/key><true\/>/);
    expect(agent).toMatch(/SuccessfulExit<\/key><false\/>/);
    expect(agent).toContain('<key>PORT</key><string>9000</string>');
    expect(agent).not.toContain('AUTH_PASSWORD');
  });
});

describe('install', () => {
  it('starts it, also with Windows, and uninstall undoes all of it', () => {
    expect(service('install', wsl)).toMatchObject({ code: 0 });
    expect(readUnitPaths(fs.readFileSync(unitFile(), 'utf-8'))).toEqual({ node: process.execPath, script: path.join(root, 'app/bin/bluemux.js') });
    expect(calls()).toEqual(expect.arrayContaining(['systemctl --user enable bluemux.service', 'systemctl --user restart bluemux.service']));
    expect(fs.readdirSync(startup)).toEqual(['bluemux-Ubuntu.vbs']);
    expect(service('status', wsl).out).toMatch(/computer: yes[^]*opens WSL: +yes/);

    expect(service('install', wsl)).toMatchObject({ code: 0 });
    expect(service('uninstall', wsl)).toMatchObject({ code: 0 });
    expect(fs.existsSync(unitFile())).toBe(false);
    expect(fs.readdirSync(startup)).toEqual([]);
  });

  it('keeps WSL awake from now on, once', () => {
    service('install', wsl);
    expect(calls().join()).toMatch(/Start-Process[^]*wscript\.exe/);
    fs.rmSync(path.join(root, 'calls'));
    standIn('pgrep', 'echo 1');
    service('install', wsl);
    expect(calls().join()).not.toContain('Start-Process');
  });

  it('never turns linger off, because that could end the terminals', () => {
    service('install');
    expect(service('uninstall').out).toMatch(/keep running[^]*sudo loginctl disable-linger/);
    expect(calls().join()).not.toContain('disable-linger');
  });

  it('keeps the address when installed again', () => {
    service('install', { env: { PORT: '9000', HOST: 'localhost' } });
    service('install');
    expect(fs.readFileSync(unitFile(), 'utf-8')).toMatch(/"PORT=9000"[^]*"HOST=localhost"/);
    service('install', { env: { PORT: '9001' } });
    expect(fs.readFileSync(unitFile(), 'utf-8')).toMatch(/"PORT=9001"[^]*"HOST=localhost"/);
  });

  it('knows WSL and its name from a terminal in bluemux, too', () => {
    flag('wsl', true);
    service('install');
    expect(fs.readdirSync(startup)).toEqual(['bluemux-Debian_12.vbs']);
    expect(service('status').out).toMatch(/opens WSL: +yes/);
    service('uninstall');
    expect(fs.readdirSync(startup)).toEqual([]);
  });

  it('says what to do when linger is refused', () => {
    flag('refuse', true);
    expect(service('install')).toMatchObject({ code: 0, out: expect.stringContaining('sudo loginctl enable-linger') });
  });

  it('does not start a second server next to one from a terminal', async () => {
    fs.mkdirSync(path.join(home, '.bluemux'));
    fs.writeFileSync(path.join(home, '.bluemux/pmux.lock'), JSON.stringify({ pid: process.pid, procId: await getProcessIdentity(process.pid) }));
    expect(service('install').out).toContain('already running');
    expect(calls().join()).not.toContain('restart');
    flag('active', true);
    service('install');
    expect(calls()).toContain('systemctl --user restart bluemux.service');
  });

  it('is not misled by the lock of a crashed server', () => {
    fs.mkdirSync(path.join(home, '.bluemux'));
    fs.writeFileSync(path.join(home, '.bluemux/pmux.lock'), JSON.stringify({ pid: process.pid, procId: 'another boot:1' }));
    expect(service('install').out).toContain('is starting');
  });

  it('prints the Windows file when it cannot be written', () => {
    flag('no-powershell', true);
    expect(service('install', wsl)).toMatchObject({ code: 0, out: expect.stringMatching(/shell:startup[^]*wsl\.exe/) });
    expect(fs.existsSync(unitFile())).toBe(true);
  });

  it('touches no Windows folder outside WSL', () => {
    service('install');
    expect(calls().join()).not.toContain('powershell');
  });

  it.each([
    ['there is no systemd', () => { flag('no-systemd', true); return 'app'; }, 'wsl.conf'],
    ['it runs through npx', () => { makeApp('_npx/1/bluemux'); return '_npx/1/bluemux'; }, 'setup.sh'],
    ['it is not built', () => { fs.rmSync(path.join(root, 'app/dist'), { recursive: true }); return 'app'; }, 'pnpm build'],
  ])('refuses when %s', (_, prepare, hint) => {
    const app = prepare();
    expect(service('install', { app })).toMatchObject({ code: 1, out: expect.stringContaining(hint) });
    expect(fs.existsSync(unitFile())).toBe(false);
  });
});

it('never changes files of others', () => {
  fs.mkdirSync(path.dirname(unitFile()), { recursive: true });
  for (const file of [unitFile(), path.join(startup, 'bluemux-Ubuntu.vbs')]) fs.writeFileSync(file, 'mine');
  expect(service('install', wsl).code).toBe(1);
  expect(service('uninstall', wsl).code).toBe(0);
  expect([unitFile(), path.join(startup, 'bluemux-Ubuntu.vbs')].map((file) => fs.readFileSync(file, 'utf-8'))).toEqual(['mine', 'mine']);
  expect(calls().join()).not.toMatch(/disable|restart/);
});

it('says when Node or bluemux moved', () => {
  service('install');
  fs.writeFileSync(unitFile(), fs.readFileSync(unitFile(), 'utf-8').replace(process.execPath, '/gone/node'));
  expect(service('status').out).toMatch(/Missing: \/gone\/node[^]*install" again/);

  service('install');
  makeApp('newer');
  expect(service('status', { app: 'newer' }).out).toMatch(/another installation: .*app\/bin[^]*install" again/);
});
