// bluemux service — start with the computer (systemd user unit, plus a keep-alive at the Windows logon for WSL)

'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const UNIT = 'bluemux.service';
const MARKER = 'Managed by bluemux. "bluemux service uninstall" removes this file.';
const POWERSHELL = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
// Exit status of a server that finds another one running (src/lib/lock.ts)
const ALREADY_RUNNING_STATUS = 75;

// PATH, because systemd's own may lack tmux or Node
const SAVED_VARIABLES = ['PATH', 'PORT', 'HOST'];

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

/** systemd expands % inside quotes too. It also expands $, but only in arguments of the program. */
const quote = (value) => `"${value.replace(/[\\"]/g, '\\$&').replace(/%/g, '%%')}"`;
const quoteArgument = (value) => quote(value).replace(/\$/g, '$$$$');

const unquote = (value) => value.replace(/%%/g, '%').replace(/\\([\\"])/g, '$1');

const buildUnit = ({ node, script, env }) => {
  const environment = SAVED_VARIABLES
    .filter((key) => env[key])
    .map((key) => `Environment=${quote(`${key}=${env[key]}`)}\n`)
    .join('');
  return `# ${MARKER}
[Unit]
Description=bluemux web server
StartLimitIntervalSec=300
StartLimitBurst=5

[Service]
${environment}ExecStart=${quote(node)} ${quoteArgument(script)}
# A stop or restart ends only the web server. tmux and the terminals in it keep running.
KillMode=process
# The terminals count as part of this service. A build killed for lack of memory shouldn't stop it.
OOMPolicy=continue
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
  const [node, script] = [...line.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((match) => unquote(match[1]));
  return { node, script: script?.replace(/\$\$/g, '$') };
};

/** What an earlier install was told, so that installing again doesn't move the server to another address. */
const readUnitAddress = (unit) =>
  Object.fromEntries([...unit.matchAll(/^Environment="(PORT|HOST)=(.*)"$/gm)].map((match) => [match[1], unquote(match[2])]));

const startupFileName = (distro) => `bluemux-${distro.replace(/[^\w.-]/g, '_')}.vbs`;

/** WSL stops a distribution without an open session, also while its services run. */
const buildStartupScript = ({ distro, user }) => [
  `' ${MARKER}`,
  "' Opens WSL in the background at logon and keeps it running, so that bluemux in it runs too.",
  `CreateObject("WScript.Shell").Run "wsl.exe -d ""${distro}"" -u ""${user}"" --exec sleep infinity", 0, False`,
  '',
].join('\r\n');

/** The terminals in bluemux don't have WSL_DISTRO_NAME. */
const findDistro = () =>
  process.env.WSL_DISTRO_NAME || tryRun('wslpath', ['-w', '/'])?.match(/^\\\\[^\\]+\\([^\\]+)\\?$/)?.[1] || null;

const findStartupFile = (distro) => {
  // WSL can be set up without the Windows folders in PATH
  const isInPath = (process.env.PATH ?? '').split(':').some((dir) => dir && fs.existsSync(path.join(dir, 'powershell.exe')));
  const powershell = isInPath ? 'powershell.exe' : POWERSHELL;
  const folder = tryRun(powershell, [
    '-NoProfile',
    '-Command',
    "[Console]::OutputEncoding = [Text.Encoding]::UTF8; [Environment]::GetFolderPath('Startup')",
  ]);
  const mounted = folder && tryRun('wslpath', ['-u', folder]);
  return mounted && fs.existsSync(mounted) ? path.join(mounted, startupFileName(distro)) : null;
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

const hasLinger = (user) => tryRun('loginctl', ['show-user', user, '--property=Linger']) === 'Linger=yes';

const isActive = () => tryRun('systemctl', ['--user', 'is-active', UNIT]) !== null;

/** Same value as getProcessIdentity in src/lib/process-utils.ts, which the server writes into its lock. */
const readProcessIdentity = (pid) => {
  const bootId = fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf-8').trim();
  const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf-8');
  return `${bootId}:${stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19]}`;
};

const isRunningElsewhere = () => {
  try {
    const { pid, procId } = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.bluemux', 'pmux.lock'), 'utf-8'));
    // The pid of a crashed server may belong to another program by now
    const identity = readProcessIdentity(pid);
    return !procId || procId === identity;
  } catch {
    return false;
  }
};

const turnOnLinger = (user) => {
  if (hasLinger(user) || tryRun('loginctl', ['--no-ask-password', 'enable-linger', user]) !== null) return;
  print('bluemux will start when you log in, and stop when you log out. To start it with the computer, run:');
  print(`  sudo loginctl enable-linger ${user}`);
};

const installStartupFile = (user) => {
  const distro = findDistro();
  if (!distro) return;
  const content = buildStartupScript({ distro, user });
  const file = findStartupFile(distro);
  try {
    if (!file) throw new ServiceError('The Windows Startup folder was not found.');
    writeOwnFile(file, content);
    print(`Windows opens WSL at your next logon: ${file}`);
  } catch (err) {
    print(`${err.message} To start WSL with Windows, press Win+R, enter shell:startup, and save this there as ${startupFileName(distro)}:`);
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

  const env = { ...(existing && readUnitAddress(existing)), PATH: process.env.PATH };
  for (const key of ['PORT', 'HOST']) if (process.env[key]) env[key] = process.env[key];
  writeOwnFile(file, buildUnit({ node: process.execPath, script, env }));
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
  turnOnLinger(user);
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
    print('bluemux was stopped. Your terminals keep running, and your data is untouched.');
    const user = os.userInfo().username;
    if (hasLinger(user)) {
      print();
      print('Your programs may still run while you are logged out. If nothing else needs that, turn it off with');
      print(`  sudo loginctl disable-linger ${user}`);
      print('This can end all your running programs, also the terminals of bluemux, at once or when you log out.');
    }
  }
  const distro = findDistro();
  const startupFile = distro && findStartupFile(distro);
  if (startupFile) removeOwnFile(startupFile);
  if (distro && !startupFile) print(`The Windows Startup folder was not found. Remove ${startupFileName(distro)} there: Win+R, shell:startup`);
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
  const distro = findDistro();
  if (distro) {
    const startupFile = findStartupFile(distro);
    print(`Windows opens WSL:        ${yesNo(!!startupFile && isOurs(readOrNull(startupFile) ?? ''))}`);
  }

  const { node, script } = readUnitPaths(unit);
  const current = fs.realpathSync(path.join(__dirname, 'bluemux.js'));
  const missing = [node, script].filter((target) => !target || !fs.existsSync(target));
  for (const target of missing) print(`Missing: ${target}`);
  // pnpm keeps the old version in its own folder after an upgrade
  if (missing.length === 0 && script !== current) print(`It runs another installation: ${script}`);
  if (missing.length > 0 || script !== current) print('Run "bluemux service install" again.');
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

module.exports = { buildStartupScript, buildUnit, main, readUnitPaths };
