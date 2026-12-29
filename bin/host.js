// What the commands that change this computer share (service, shortcut)

'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const POWERSHELL = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
const DEFAULT_PORT = '28022';

class HostError extends Error {}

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

const isWsl = () => !!process.env.WSL_DISTRO_NAME || os.release().toLowerCase().includes('microsoft');

/** The terminals in bluemux don't have WSL_DISTRO_NAME. */
const findDistro = () =>
  process.env.WSL_DISTRO_NAME || tryRun('wslpath', ['-w', '/'])?.match(/^\\\\[^\\]+\\([^\\]+)\\?$/)?.[1] || null;

/** WSL can be set up without the Windows folders in PATH. */
const powershell = (script) => {
  const isInPath = (process.env.PATH ?? '').split(':').some((dir) => dir && fs.existsSync(path.join(dir, 'powershell.exe')));
  return run(isInPath ? 'powershell.exe' : POWERSHELL, [
    '-NoProfile',
    '-Command',
    `[Console]::OutputEncoding = [Text.Encoding]::UTF8; ${script}`,
  ]);
};

/** A folder of the Windows user, as WSL sees it. */
const findWindowsFolder = (name) => {
  try {
    const mounted = run('wslpath', ['-u', powershell(`[Environment]::GetFolderPath('${name}')`)]);
    return mounted && fs.existsSync(mounted) ? mounted : null;
  } catch {
    return null;
  }
};

/** Runs one of the commands of a module, and ends with its exit status. */
const runCommand = (group, commands, name) => {
  const command = Object.hasOwn(commands, name ?? '') ? commands[name] : null;
  if (!command) {
    process.stderr.write(`usage: bluemux ${group} ${Object.keys(commands).join(' | ')}\n`);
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

module.exports = { DEFAULT_PORT, HostError, findDistro, findWindowsFolder, isWsl, powershell, print, readOrNull, run, runCommand, tryRun };
