// bluemux service — start with the computer (systemd user unit, plus a keep-alive at the Windows logon for WSL; a launch agent on a Mac)

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { HostError, findDistro, findWindowsFolder, powershell, print, readOrNull, run, runCommand, tryRun } = require('./host.js');

const UNIT = 'bluemux.service';
const MARKER = 'Managed by bluemux. "bluemux service uninstall" removes this file.';
const AGENT = 'com.am-consultingai.bluemux';
const AGENT_START_ATTEMPTS = 20;
const AGENT_START_DELAY_MS = 500;
// Exit status of a server that finds another one running (src/lib/lock.ts)
const ALREADY_RUNNING_STATUS = 75;

// PATH, because systemd's own may lack tmux or Node
const SAVED_VARIABLES = ['PATH', 'PORT', 'HOST'];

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

/**
 * WSL stops a distribution without an open session, also while its services run. No quotes around the names: wsl.exe
 * takes them for a part of the name. Neither can contain spaces.
 */
const buildStartupScript = ({ distro, user }) => [
  `' ${MARKER}`,
  "' Opens WSL in the background at logon and keeps it running, so that bluemux in it runs too.",
  `CreateObject("WScript.Shell").Run "wsl.exe -d ${distro} -u ${user} --exec sleep infinity", 0, False`,
  '',
].join('\r\n');

const findStartupFile = (distro) => {
  const folder = findWindowsFolder('Startup');
  return folder && path.join(folder, startupFileName(distro));
};

const isOurs = (content) => content.includes(MARKER);

const writeOwnFile = (file, content) => {
  const existing = readOrNull(file);
  if (existing !== null && !isOurs(existing)) {
    throw new HostError(`${file} exists and was not written by bluemux. Move it away first.`);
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
  if (process.platform !== 'linux') throw new HostError('This needs macOS, or Linux with systemd.');
  if (tryRun('systemctl', ['--user', 'show-environment']) === null) {
    throw new HostError('systemd does not run for your user. On WSL, add "[boot] systemd=true" to /etc/wsl.conf and restart WSL.');
  }
};

const requireInstalled = (script) => {
  if (/[\\/](_npx|dlx-[^\\/]*|dlx)[\\/]/.test(script)) {
    throw new HostError('bluemux runs from a temporary folder here. Get the source and run ./setup.sh instead.');
  }
  if (!fs.existsSync(path.join(path.dirname(script), '..', 'dist', 'server.js'))) {
    throw new HostError('bluemux is not built yet. Run "pnpm build" first.');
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
    if (process.platform === 'darwin') return process.kill(pid, 0);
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

/** Now already: WSL would stop bluemux soon after the last window of it is closed. */
const keepAwake = (startupFile) => {
  if (tryRun('pgrep', ['-u', String(os.userInfo().uid), '-xf', 'sleep infinity']) !== null) return;
  const script = run('wslpath', ['-w', startupFile]).replace(/['\u2018\u2019]/g, '$&$&');
  powershell(`Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\\wscript.exe') -ArgumentList ('"' + '${script}' + '"')`);
};

const installStartupFile = (user) => {
  const distro = findDistro();
  if (!distro) return;
  const content = buildStartupScript({ distro, user });
  const file = findStartupFile(distro);
  try {
    if (!file) throw new HostError('The Windows Startup folder was not found.');
    writeOwnFile(file, content);
    print(`Windows opens WSL when you log in: ${file}`);
    keepAwake(file);
  } catch (err) {
    print(`${err.message} To start WSL with Windows, press Win+R, enter shell:startup, and save this there as ${startupFileName(distro)}:`);
    print();
    print(content);
  }
};

const escapeXml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** AbandonProcessGroup: the terminals keep running when the web server stops. */
const buildAgent = ({ node, script, env, log }) => `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${MARKER} -->
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${AGENT}</string>
  <key>ProgramArguments</key>
  <array><string>${escapeXml(node)}</string><string>${escapeXml(script)}</string></array>
  <key>EnvironmentVariables</key>
  <dict>
${SAVED_VARIABLES.filter((key) => env[key]).map((key) => `    <key>${key}</key><string>${escapeXml(env[key])}</string>\n`).join('')}  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>AbandonProcessGroup</key><true/>
  <key>StandardOutPath</key><string>${escapeXml(log)}</string>
  <key>StandardErrorPath</key><string>${escapeXml(log)}</string>
</dict>
</plist>
`;

const agentFile = () => path.join(os.homedir(), 'Library', 'LaunchAgents', `${AGENT}.plist`);
const agentDomain = () => `gui/${os.userInfo().uid}`;
const isAgentLoaded = () => tryRun('launchctl', ['print', `${agentDomain()}/${AGENT}`]) !== null;

const readAgentAddress = (agent) =>
  Object.fromEntries([...agent.matchAll(/<key>(PORT|HOST)<\/key><string>([^<]*)<\/string>/g)].map((match) => [match[1], match[2]]));

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** The old one takes a moment to go, and until then a new one is refused. */
const startAgent = (file) => {
  tryRun('launchctl', ['bootout', `${agentDomain()}/${AGENT}`]);
  for (let attempt = 1; ; attempt++) {
    try {
      run('launchctl', ['bootstrap', agentDomain(), file]);
      return;
    } catch (err) {
      if (attempt === AGENT_START_ATTEMPTS) throw err;
      pause(AGENT_START_DELAY_MS);
    }
  }
};

const mac = {
  install: () => {
    const script = fs.realpathSync(path.join(__dirname, 'bluemux.js'));
    requireInstalled(script);
    const file = agentFile();
    const wasLoaded = isAgentLoaded();
    const existing = readOrNull(file);
    const env = { ...(existing && isOurs(existing) && readAgentAddress(existing)), PATH: process.env.PATH };
    for (const key of ['PORT', 'HOST']) if (process.env[key]) env[key] = process.env[key];
    const log = path.join(os.homedir(), 'Library', 'Logs', 'bluemux.log');
    fs.mkdirSync(path.dirname(log), { recursive: true });
    writeOwnFile(file, buildAgent({ node: process.execPath, script, env, log }));
    print(`Installed ${file}`);
    if (!wasLoaded && isRunningElsewhere()) {
      print('bluemux is already running, so it was not started again. The service takes over at the next login.');
      return;
    }
    startAgent(file);
    print('bluemux is starting. It also starts when you log in.');
  },
  uninstall: () => {
    const existing = readOrNull(agentFile());
    if (existing !== null && isOurs(existing) && isAgentLoaded()) {
      run('launchctl', ['bootout', `${agentDomain()}/${AGENT}`]);
      print('bluemux was stopped. Your terminals keep running, and your data is untouched.');
    }
    removeOwnFile(agentFile());
  },
  status: () => {
    const isInstalled = readOrNull(agentFile()) !== null;
    if (!isInstalled) print('Not installed. "bluemux service install" starts bluemux when you log in.');
    else print(`Starts when you log in: yes\nRunning:                ${isAgentLoaded() ? 'yes' : 'no'}`);
  },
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
    throw new HostError(`${file} exists and was not written by bluemux. Move it away first.`);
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

const main = (name) => runCommand('service', process.platform === 'darwin' ? mac : { install, uninstall, status }, name);

module.exports = { MARKER, buildAgent, buildStartupScript, buildUnit, main, readUnitAddress, readUnitPaths, unitFile };
