// bluemux service — start with the computer (systemd user unit, plus a keep-alive at the Windows logon for WSL)

'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const UNIT = 'bluemux.service';
const MARKER = 'Managed by bluemux. "bluemux service uninstall" removes this file.';
const LINGER_NOTE = 'Linger was turned on by bluemux.';
const POWERSHELL = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
// Exit status of a server that finds another one running (src/lib/lock.ts)
const ALREADY_RUNNING_STATUS = 75;

class ServiceError extends Error {}

const run = (command, args) =>
  execFileSync(command, args, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 }).trim();

const tryRun = (command, args) => {
  try {
    return run(command, args);
  } catch {
    return null;
  }
};

const print = (line = '') => process.stdout.write(`${line}\n`);

const readOrNull = (file) => {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
};

const unitFile = () =>
  path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'systemd', 'user', UNIT);

/** systemd expands % and $ inside quotes too. */
const quote = (value) =>
  `"${value.replace(/[\\"]/g, '\\$&').replace(/%/g, '%%').replace(/\$/g, '$$$$')}"`;

const unquote = (value) =>
  value.replace(/\$\$/g, '$').replace(/%%/g, '%').replace(/\\([\\"])/g, '$1');

const buildUnit = ({ node, script, env, hasTurnedOnLinger }) => {
  const environment = ['PORT', 'HOST']
    .filter((key) => env[key])
    .map((key) => `Environment="${key}=${env[key].replace(/[\\"]/g, '\\$&').replace(/%/g, '%%')}"\n`)
    .join('');
  return `# ${MARKER}
${hasTurnedOnLinger ? `# ${LINGER_NOTE}\n` : ''}[Unit]
Description=bluemux web server
StartLimitIntervalSec=300
StartLimitBurst=5

[Service]
${environment}ExecStart=${quote(node)} ${quote(script)}
# A stop or restart ends only the web server. tmux and the terminals in it keep running.
KillMode=process
Restart=on-failure
RestartSec=5
RestartPreventExitStatus=${ALREADY_RUNNING_STATUS}

[Install]
WantedBy=default.target
`;
};

/** The files the unit runs, so that `status` can tell when Node or bluemux moved. */
const readUnitPaths = (unit) => {
  const line = unit.match(/^ExecStart=(.*)$/m)?.[1] ?? '';
  return [...line.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => unquote(match[1]));
};

/** WSL stops a distribution without an open session, also while its services run. */
const buildStartupScript = ({ distro, user }) => [
  `' ${MARKER}`,
  "' Opens WSL in the background at logon and keeps it running, so that bluemux in it runs too.",
  `CreateObject("WScript.Shell").Run "wsl.exe -d ""${distro}"" -u ""${user}"" --exec sleep infinity", 0, False`,
  '',
].join('\r\n');

const findStartupFile = () => {
  if (!process.env.WSL_DISTRO_NAME) return null;
  // WSL can be set up without the Windows folders in PATH
  const isInPath = (process.env.PATH ?? '').split(':').some((dir) => dir && fs.existsSync(path.join(dir, 'powershell.exe')));
  const powershell = isInPath ? 'powershell.exe' : POWERSHELL;
  const folder = tryRun(powershell, [
    '-NoProfile',
    '-Command',
    "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetFolderPath('Startup')",
  ]);
  const mounted = folder && tryRun('wslpath', ['-u', folder]);
  return mounted && fs.existsSync(mounted) ? path.join(mounted, 'bluemux.vbs') : null;
};

const isOurs = (content) => content.includes(MARKER);

const writeOwnFile = (file, content) => {
  const existing = readOrNull(file);
  if (existing !== null && !isOurs(existing)) {
    throw new ServiceError(`${file} exists and was not written by bluemux. Move it away first.`);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};

const removeOwnFile = (file) => {
  const existing = readOrNull(file);
  if (existing === null) return;
  if (!isOurs(existing)) {
    print(`Left alone, not written by bluemux: ${file}`);
    return;
  }
  fs.unlinkSync(file);
  print(`Removed ${file}`);
};

const requireSystemd = () => {
  if (process.platform !== 'linux') {
    throw new ServiceError('This needs Linux with systemd. On macOS, use "Launch at login" in the desktop app.');
  }
  if (tryRun('systemctl', ['--user', 'show-environment']) === null) {
    throw new ServiceError('systemd does not run for your user. On WSL, add "[boot] systemd=true" to /etc/wsl.conf and restart WSL.');
  }
};

const requireInstalled = (script) => {
  if (/[\\/](_npx|dlx-[^\\/]*|dlx)[\\/]/.test(script)) {
    throw new ServiceError('bluemux runs from a temporary folder here. Install it first: npm install -g bluemux');
  }
  if (!fs.existsSync(path.join(path.dirname(script), '..', 'dist', 'server.js'))) {
    throw new ServiceError('bluemux is not built yet. Run "pnpm build" first.');
  }
};

const isActive = () => tryRun('systemctl', ['--user', 'is-active', UNIT]) !== null;

const isRunningElsewhere = () => {
  try {
    const { pid } = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.bluemux', 'pmux.lock'), 'utf-8'));
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
};

const turnOnLinger = (user) => {
  if (tryRun('loginctl', ['show-user', user, '--property=Linger']) === 'Linger=yes') return false;
  if (tryRun('loginctl', ['--no-ask-password', 'enable-linger', user]) !== null) return true;
  print('bluemux will start when you log in, and stop when you log out. To start it with the computer, run:');
  print(`  sudo loginctl enable-linger ${user}`);
  return false;
};

const installStartupFile = (user) => {
  const distro = process.env.WSL_DISTRO_NAME;
  if (!distro) return;
  const content = buildStartupScript({ distro, user });
  const file = findStartupFile();
  try {
    if (!file) throw new ServiceError('The Windows Startup folder was not found.');
    writeOwnFile(file, content);
    print(`Windows opens WSL at your next logon: ${file}`);
  } catch (err) {
    print(`${err.message} To start WSL with Windows, press Win+R, enter shell:startup, and save this there as bluemux.vbs:`);
    print();
    print(content);
  }
};

const install = () => {
  requireSystemd();
  const script = fs.realpathSync(path.join(__dirname, 'bluemux.js'));
  requireInstalled(script);

  const user = os.userInfo().username;
  const file = unitFile();
  const wasActive = isActive();
  const existing = readOrNull(file);
  if (existing !== null && !isOurs(existing)) {
    throw new ServiceError(`${file} exists and was not written by bluemux. Move it away first.`);
  }

  const hasTurnedOnLinger = turnOnLinger(user) || !!existing?.includes(LINGER_NOTE);
  writeOwnFile(file, buildUnit({ node: process.execPath, script, env: process.env, hasTurnedOnLinger }));
  run('systemctl', ['--user', 'daemon-reload']);
  run('systemctl', ['--user', 'enable', UNIT]);
  print(`Installed ${file}`);

  if (!wasActive && isRunningElsewhere()) {
    print('bluemux is already running, so it was not started again. The service takes over at the next start.');
  } else {
    run('systemctl', ['--user', 'reset-failed', UNIT]);
    run('systemctl', ['--user', 'restart', UNIT]);
    print('bluemux is starting.');
  }
  installStartupFile(user);
};

const uninstall = () => {
  requireSystemd();
  const file = unitFile();
  const existing = readOrNull(file);
  const isOwn = existing !== null && isOurs(existing);
  if (isOwn) run('systemctl', ['--user', 'disable', '--now', UNIT]);
  removeOwnFile(file);
  if (isOwn) {
    run('systemctl', ['--user', 'daemon-reload']);
    if (existing.includes(LINGER_NOTE)) tryRun('loginctl', ['--no-ask-password', 'disable-linger', os.userInfo().username]);
    print('bluemux was stopped. Your terminals keep running, and your data is untouched.');
  }
  const startupFile = findStartupFile();
  if (startupFile) removeOwnFile(startupFile);
};

const status = () => {
  requireSystemd();
  const unit = readOrNull(unitFile());
  if (unit === null) {
    print('Not installed. "bluemux service install" starts bluemux with the computer.');
    return;
  }
  const yesNo = (value) => (value ? 'yes' : 'no');
  print(`Starts with the computer: ${yesNo(tryRun('systemctl', ['--user', 'is-enabled', UNIT]) === 'enabled')}`);
  print(`Running:                  ${yesNo(isActive())}`);
  const missing = readUnitPaths(unit).filter((target) => !fs.existsSync(target));
  for (const target of missing) print(`Missing: ${target}`);
  if (missing.length > 0) print('Run "bluemux service install" again.');
  if (process.env.WSL_DISTRO_NAME) {
    const startupFile = findStartupFile();
    print(`Windows opens WSL:        ${yesNo(!!startupFile && fs.existsSync(startupFile))}`);
  }
};

const COMMANDS = { install, uninstall, status };

const main = (name) => {
  const command = Object.hasOwn(COMMANDS, name ?? '') ? COMMANDS[name] : null;
  if (!command) {
    process.stderr.write('usage: bluemux service install | uninstall | status\n');
    return 1;
  }
  try {
    command();
    return 0;
  } catch (err) {
    process.stderr.write(`error: ${(err.stderr || err.message).toString().trim()}\n`);
    return 1;
  }
};

module.exports = { MARKER, buildStartupScript, buildUnit, main, readUnitPaths };
