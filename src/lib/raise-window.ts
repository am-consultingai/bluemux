import { spawn } from 'child_process';
import fs from 'fs';

// WSL can be set up without the Windows folders in PATH
const POWERSHELL = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
const GIVE_UP_MS = 12_000;
/** A shorter name is found in too many titles. */
const MIN_INSIDE_TITLE = 5;

/**
 * Windows lets only the program in front put a window there, or one that has just had input. What WSL starts is
 * neither, so its windows open behind the browser. The key pressed for that, 0xE8, is one that Windows assigns to nothing.
 *
 * The window is the one whose title starts with the name or contains it, else one that appeared meanwhile. As soon as the user goes to
 * another window, nothing is raised any more.
 */
const buildScript = (name: string): string => `
$ErrorActionPreference = 'Stop'
$name = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${Buffer.from(name).toString('base64')}'))
Add-Type -Namespace Bluemux -Name Win -MemberDefinition '
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder t, int n);
public delegate bool Visit(IntPtr h, IntPtr l);
[DllImport("user32.dll")] public static extern bool EnumWindows(Visit v, IntPtr l);
public static System.Collections.Generic.List<System.Collections.Generic.KeyValuePair<IntPtr, string>> All() {
  var all = new System.Collections.Generic.List<System.Collections.Generic.KeyValuePair<IntPtr, string>>();
  EnumWindows((h, l) => {
    var t = new System.Text.StringBuilder(500);
    if (IsWindowVisible(h) && GetWindowText(h, t, 500) > 0) all.Add(new System.Collections.Generic.KeyValuePair<IntPtr, string>(h, t.ToString()));
    return true;
  }, IntPtr.Zero);
  return all;
}'
$front = [Bluemux.Win]::GetForegroundWindow()
$known = @([Bluemux.Win]::All() | ForEach-Object { $_.Key })
$clock = [Diagnostics.Stopwatch]::StartNew()
while ($clock.ElapsedMilliseconds -lt 8000) {
  $all = @([Bluemux.Win]::All() | Where-Object { $_.Key -ne $front })
  $window = $all | Where-Object { $_.Value.StartsWith($name, [StringComparison]::OrdinalIgnoreCase) } | Select-Object -First 1
  if (-not $window -and $name.Length -ge ${MIN_INSIDE_TITLE}) { $window = $all | Where-Object { $_.Value.IndexOf($name, [StringComparison]::OrdinalIgnoreCase) -ge 0 } | Select-Object -First 1 }
  if (-not $window -and $clock.ElapsedMilliseconds -gt 2000) { $window = $all | Where-Object { $known -notcontains $_.Key } | Select-Object -First 1 }
  $now = [Bluemux.Win]::GetForegroundWindow()
  if ($now -ne $front -and $now -ne [IntPtr]::Zero) { exit }
  if ($window) {
    if ([Bluemux.Win]::IsIconic($window.Key)) { [void][Bluemux.Win]::ShowWindow($window.Key, 9) }
    [Bluemux.Win]::keybd_event(0xE8, 0, 0, [UIntPtr]::Zero)
    [Bluemux.Win]::keybd_event(0xE8, 0, 2, [UIntPtr]::Zero)
    [void][Bluemux.Win]::SetForegroundWindow($window.Key)
    exit
  }
  Start-Sleep -Milliseconds 100
}
`;

/** Brings the window that is about to open on Windows to the front. Whatever goes wrong, the file is open anyway. */
export const raiseWindow = (name: string): void => {
  if (!fs.existsSync(POWERSHELL)) return;
  const child = spawn(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', buildScript(name)], {
    detached: true,
    stdio: 'ignore',
    timeout: GIVE_UP_MS,
  });
  child.once('error', () => {});
  child.unref();
};
