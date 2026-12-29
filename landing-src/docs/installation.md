---
title: Installation
description: Install options — npx, global, macOS native app, or from source.
eyebrow: Getting Started
permalink: /docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux is built on your own computer from its source. One script does all of it.

## Install

On Linux, macOS, or Windows with WSL:

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux
~/bluemux/setup.sh
```

The script checks the computer first and says what to fix. It needs no administrator rights, except to install tmux if that is missing, and then it asks. When it is done, bluemux runs at [http://localhost:28022](http://localhost:28022) and starts with the computer. On Windows it is in the Start menu too.

{% call callout('warning') %}
bluemux isn't on npm. Don't install a package of that name.
{% endcall %}

## Requirements

- **Linux, macOS 13+, or Windows 10 / 11 with WSL 2** — Alpine Linux doesn't work.
- **[tmux](https://github.com/tmux/tmux)** 3.0 or newer.
- **About 3 GB of disk space.**
- **systemd** on Linux and in WSL, to start with the computer. Current Ubuntu versions have it.

Node.js and pnpm aren't needed. If yours are missing or too old, bluemux gets its own copies in `~/.local/share/bluemux`, and yours stay as they are.

**Windows without WSL yet:** open PowerShell, run `wsl --install`, restart Windows, and open "Ubuntu" from the Start menu once. Run the two commands there.

## Options

| Command | What it does |
| --- | --- |
| `./setup.sh` | Checks, builds, installs, and starts bluemux |
| `./setup.sh --not-install` | Checks and builds only |
| `./setup.sh --check` | Checks only |
| `./setup.sh --port 9000` | Uses another port |

## Update and remove

Update with `cd ~/bluemux && git pull && ./setup.sh`. Your terminals keep running.

Remove it with `bluemux service uninstall`, and on Windows also `bluemux shortcut uninstall`, or uninstall bluemux in the Windows settings. Your data stays in `~/.bluemux`.

## Port and env vars

bluemux listens on **28022** (web + ssh, for humor). Override with `PORT`:

```bash
PORT=9000 bluemux
```

Logging is controlled with `LOG_LEVEL` (default `info`) and `LOG_LEVELS` for per-module overrides:

```bash
LOG_LEVEL=debug bluemux
# only debug the Claude hook module
LOG_LEVELS=hooks=debug bluemux
# multiple modules at once
LOG_LEVELS=hooks=debug,status=warn bluemux
```

Available levels: `trace` · `debug` · `info` · `warn` · `error` · `fatal`. Modules not listed in `LOG_LEVELS` fall back to `LOG_LEVEL`.

See [Ports & env vars](/bluemux/docs/ports-env-vars/) for the full list.

## Start on boot

{% call callout('tip', 'Easiest option') %}
If you use the macOS app, enable **Settings → General → Launch at login**. No scripts to write.
{% endcall %}

On Linux with systemd, and in WSL, one command does it. It needs a global install, not `npx`. In a checkout, run `pnpm build` first and use `node bin/bluemux.js` instead of `bluemux`:

```bash
bluemux service install
```

bluemux then starts with the computer and keeps running after you log out. `PORT` and `HOST` are saved if they are set when you run the command. Restarting or stopping the service leaves your terminals running.

In WSL the command also puts a small script, `bluemux-<distribution>.vbs`, in the Windows Startup folder. It opens WSL in the background when you log in to Windows, because WSL doesn't start or stay open by itself.

| Command | What it does |
|---|---|
| `bluemux service status` | Says whether it is installed and running |
| `bluemux service uninstall` | Undoes the installation; terminals and data stay |
| `systemctl --user restart bluemux` | Restarts bluemux |

Run `bluemux service install` again after upgrading bluemux or switching to another Node.js version. It restarts bluemux and keeps the saved `PORT` and `HOST`. After `wsl --shutdown`, open the script in the Startup folder or log in to Windows again.

On macOS without the app, wrap `bluemux` in launchd.

## Updating

| Method | Command |
|---|---|
| npx | automatic (latest each run) |
| Global npm | `cd ~/bluemux && git pull && ./setup.sh` |
| macOS app | automatic (app updates on launch) |
| From source | `git pull && pnpm install && pnpm start` |

## Uninstall

```bash
bluemux service uninstall         # if it starts with the computer
npm uninstall -g bluemux          # or pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # wipes settings and session data
```

The native app drags to Trash normally. See [Data directory](/bluemux/docs/data-directory/) for exactly what's stored under `~/.bluemux/`.
