// bluemux shortcut — an entry in the Windows Start menu and in the list of installed apps, for bluemux in WSL

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { DEFAULT_PORT, HostError, findDistro, findWindowsFolder, isWsl, powershell, print, readOrNull, run, runCommand } = require('./host.js');
const { MARKER: SERVICE_MARKER, readUnitAddress, unitFile } = require('./service.js');

const MARKER = 'Managed by bluemux. "bluemux shortcut uninstall" removes this file.';
const REGISTRY_KEY = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\bluemux';
const WAIT_SECONDS = 60;

/** Windows Script Host reads other encodings than its own only with this mark. */
const toWindowsText = (text) => Buffer.from(`\ufeff${text}`, 'utf16le');
const fromWindowsText = (buffer) => buffer.toString('utf16le');

const quoteVbs = (value) => `"${value.replace(/"/g, '""')}"`;
const quotePowershell = (value) => `'${value.replace(/['\u2018\u2019]/g, '$&$&')}'`;
const lines = (...parts) => `${parts.join('\r\n')}\r\n`;

/**
 * Opens bluemux in a window of its own. If it doesn't answer, WSL is asleep or the server was stopped: both are
 * started, and WSL is kept awake, because it stops a distribution without an open session. wsl.exe takes quotes around
 * the names for a part of them.
 */
const buildLauncher = ({ distro, user, uid, port }) => lines(
  `' ${MARKER}`,
  'Option Explicit',
  'Dim shell, files, url, waited',
  'Set shell = CreateObject("WScript.Shell")',
  'Set files = CreateObject("Scripting.FileSystemObject")',
  `url = "http://localhost:${port}"`,
  '',
  'Function IsUp()',
  '  Dim request',
  '  IsUp = False',
  '  On Error Resume Next',
  '  Set request = CreateObject("MSXML2.ServerXMLHTTP.6.0")',
  '  request.setTimeouts 1000, 1000, 2000, 2000',
  '  request.open "GET", url & "/api/health", False',
  '  request.send',
  '  If Err.Number = 0 Then IsUp = (InStr(request.responseText, """app"":""bluemux""") > 0)',
  'End Function',
  '',
  'Function FindBrowser()',
  '  Dim place',
  '  FindBrowser = ""',
  '  For Each place In Array("%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe", "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe", "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe", "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe", "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe")',
  '    If FindBrowser = "" And files.FileExists(shell.ExpandEnvironmentStrings(place)) Then FindBrowser = shell.ExpandEnvironmentStrings(place)',
  '  Next',
  'End Function',
  '',
  'If Not IsUp() Then',
  `  shell.Run ${quoteVbs(`wsl.exe -d ${distro} -u ${user} --exec /bin/sh -c "XDG_RUNTIME_DIR=/run/user/${uid} systemctl --user start bluemux.service; exec sleep infinity"`)}, 0, False`,
  '  waited = 0',
  `  Do While waited < ${WAIT_SECONDS}`,
  '    WScript.Sleep 1000',
  '    waited = waited + 1',
  '    If IsUp() Then Exit Do',
  '  Loop',
  '  If Not IsUp() Then',
  '    MsgBox "bluemux did not start." & vbCrLf & vbCrLf & "Open WSL and run: bluemux service status", vbExclamation, "bluemux"',
  '    WScript.Quit 1',
  '  End If',
  'End If',
  '',
  'If FindBrowser() = "" Then',
  '  shell.Run url',
  'Else',
  '  shell.Run """" & FindBrowser() & """ --app=" & url, 1, False',
  'End If',
);

/** Runs without WSL, so that it also works after WSL was removed. Called with /quiet it asks nothing. */
const buildUninstaller = () => lines(
  `' ${MARKER}`,
  'Option Explicit',
  'Dim shell, files, folder, file, text',
  'Set shell = CreateObject("WScript.Shell")',
  'Set files = CreateObject("Scripting.FileSystemObject")',
  'If WScript.Arguments.Named.Exists("quiet") = False Then',
  '  If MsgBox("Remove bluemux from Windows?" & vbCrLf & vbCrLf & "This removes the Start menu entry and stops bluemux from starting with Windows. bluemux itself, your sessions and your settings stay in WSL.", vbYesNo + vbQuestion, "bluemux") <> vbYes Then WScript.Quit 0',
  'End If',
  'On Error Resume Next',
  'files.DeleteFile files.BuildPath(shell.SpecialFolders("Programs"), "bluemux.lnk")',
  'For Each file In files.GetFolder(shell.SpecialFolders("Startup")).Files',
  '  If LCase(Left(file.Name, 8)) = "bluemux-" And LCase(files.GetExtensionName(file.Name)) = "vbs" Then',
  '    text = files.OpenTextFile(file.Path).ReadAll',
  `    If InStr(text, ${quoteVbs(SERVICE_MARKER)}) > 0 Then file.Delete`,
  '  End If',
  'Next',
  'shell.RegDelete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\bluemux\\"',
  'folder = files.GetParentFolderName(WScript.ScriptFullName)',
  'files.DeleteFile files.BuildPath(folder, "bluemux.ico")',
  'files.DeleteFile files.BuildPath(folder, "launch.vbs")',
  'files.DeleteFile WScript.ScriptFullName',
  // Only after this script has ended can its folder go. rmdir leaves a folder that isn't empty
  'shell.CurrentDirectory = shell.ExpandEnvironmentStrings("%SystemRoot%")',
  'shell.Run "cmd.exe /c ping -n 3 127.0.0.1 >nul & rmdir """ & folder & """", 0, False',
);

const requireWsl = () => {
  if (!isWsl()) throw new HostError('This is for bluemux in WSL. Elsewhere, install it from the browser: menu > Install page as app.');
};

const findPlaces = () => {
  const local = findWindowsFolder('LocalApplicationData');
  const programs = findWindowsFolder('Programs');
  if (!local || !programs) throw new HostError('Windows could not be reached from WSL. Check that running Windows programs is allowed in /etc/wsl.conf ([interop] enabled).');
  const folder = path.join(local, 'bluemux');
  return {
    folder,
    launcher: path.join(folder, 'launch.vbs'),
    uninstaller: path.join(folder, 'uninstall.vbs'),
    icon: path.join(folder, 'bluemux.ico'),
    link: path.join(programs, 'bluemux.lnk'),
  };
};

const isOurs = (file) => {
  try {
    return fromWindowsText(fs.readFileSync(file)).includes(MARKER);
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
};

const readVersion = () => JSON.parse(readOrNull(path.join(__dirname, '..', 'package.json')) ?? '{}').version ?? '';

const install = () => {
  requireWsl();
  const distro = findDistro();
  if (!distro) throw new HostError('The name of this WSL distribution was not found.');
  const places = findPlaces();
  for (const file of [places.launcher, places.uninstaller]) {
    if (fs.existsSync(file) && !isOurs(file)) throw new HostError(`${file} exists and was not written by bluemux. Move it away first.`);
  }
  if (fs.existsSync(places.link) && !isOurs(places.launcher)) {
    throw new HostError(`${places.link} exists and was not made by bluemux. Move it away first.`);
  }

  const unit = readOrNull(unitFile());
  const port = process.env.PORT || (unit && readUnitAddress(unit).PORT) || DEFAULT_PORT;
  if (!/^\d+$/.test(port)) throw new HostError(`Not a port: ${port}`);
  const { username, uid } = os.userInfo();

  fs.mkdirSync(places.folder, { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'bluemux.ico'), places.icon);
  fs.writeFileSync(places.launcher, toWindowsText(buildLauncher({ distro, user: username, uid, port })));
  fs.writeFileSync(places.uninstaller, toWindowsText(buildUninstaller()));

  const toWindows = (file) => run('wslpath', ['-w', file]);
  const [folder, launcher, uninstaller, icon] = [places.folder, places.launcher, places.uninstaller, places.icon].map(toWindows);
  powershell([
    "$ErrorActionPreference = 'Stop'",
    "$wscript = Join-Path $env:SystemRoot 'System32\\wscript.exe'",
    "$link = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Programs')) 'bluemux.lnk'))",
    '$link.TargetPath = $wscript',
    `$link.Arguments = '"' + ${quotePowershell(launcher)} + '"'`,
    // What it starts keeps running there, and Windows can't remove a folder that is in use
    '$link.WorkingDirectory = $env:USERPROFILE',
    `$link.IconLocation = ${quotePowershell(`${icon},0`)}`,
    "$link.Description = 'Claude Code and Codex sessions on one screen'",
    '$link.Save()',
    `New-Item -Path '${REGISTRY_KEY}' -Force | Out-Null`,
    `$values = @{ DisplayName = 'bluemux'; DisplayVersion = ${quotePowershell(readVersion())}; Publisher = 'am-consultingai'; DisplayIcon = ${quotePowershell(icon)}; InstallLocation = ${quotePowershell(folder)}; UninstallString = '"' + $wscript + '" "' + ${quotePowershell(uninstaller)} + '"'; QuietUninstallString = '"' + $wscript + '" "' + ${quotePowershell(uninstaller)} + '" /quiet' }`,
    `foreach ($name in $values.Keys) { Set-ItemProperty -Path '${REGISTRY_KEY}' -Name $name -Value $values[$name] }`,
    `foreach ($name in 'NoModify', 'NoRepair') { Set-ItemProperty -Path '${REGISTRY_KEY}' -Name $name -Value 1 -Type DWord }`,
  ].join('; '));
  print('bluemux is in the Windows Start menu, and in the list of installed apps.');
};

const uninstall = () => {
  requireWsl();
  const places = findPlaces();
  if (!isOurs(places.launcher)) {
    print('Not installed.');
    return;
  }
  for (const file of [places.link, places.icon, places.launcher, places.uninstaller]) fs.rmSync(file, { force: true });
  if (fs.readdirSync(places.folder).length === 0) fs.rmdirSync(places.folder);
  powershell(`Remove-Item -Path '${REGISTRY_KEY}' -ErrorAction SilentlyContinue`);
  print('bluemux was removed from the Windows Start menu. bluemux itself is untouched.');
};

const status = () => {
  requireWsl();
  const places = findPlaces();
  const isInstalled = isOurs(places.launcher) && fs.existsSync(places.link);
  print(isInstalled ? 'bluemux is in the Windows Start menu.' : 'Not installed. "bluemux shortcut install" adds bluemux to the Windows Start menu.');
};

const main = (name) => runCommand('shortcut', { install, uninstall, status }, name);

module.exports = { buildLauncher, buildUninstaller, main, toWindowsText };
