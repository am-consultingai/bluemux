---
title: Installation
description: Install options — npx, global, macOS native app, or from source.
eyebrow: Getting Started
permalink: /docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

If you ran `npx bluemux@latest` in [Quickstart](/bluemux/docs/quickstart/) and that was enough, you're done. This page is for everyone who wants a persistent install, a desktop app, or to run from source.

## Requirements

- **macOS 13+ or Linux** — Windows is not supported. WSL2 usually works but is outside our test matrix.
- **[Node.js](https://nodejs.org) 20 or newer** — check with `node -v`.
- **[tmux](https://github.com/tmux/tmux)** — any 3.0+ release.

## Install methods

### npx (no install)

```bash
npx bluemux@latest
```

Downloads bluemux on first run and caches it under `~/.npm/_npx/`. Best for trying it out or running ad hoc on a remote box. Each run uses the latest published version.

### Global install

```bash
npm install -g bluemux
bluemux
```

pnpm and yarn work the same way (`pnpm add -g bluemux` / `yarn global add bluemux`). Starts faster on subsequent runs because nothing needs to be resolved. Upgrade with `npm update -g bluemux`.

The binary is also available as `pmux` for brevity.

### macOS native app

Download the latest `.dmg` from [Releases](https://github.com/am-consultingai/bluemux/releases/latest) — Apple Silicon and Intel builds are provided. Auto-update is built in.

The app bundles Node, tmux, and the bluemux server, and adds:

- A menu bar icon with server status
- Native notifications (separate from Web Push)
- Automatic launch on login (toggle in **Settings → General**)

### Run from source

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

For development (hot reload):

```bash
pnpm dev
```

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
| Global npm | `npm update -g bluemux` |
| macOS app | automatic (app updates on launch) |
| From source | `git pull && pnpm install && pnpm start` |

## Uninstall

```bash
bluemux service uninstall         # if it starts with the computer
npm uninstall -g bluemux          # or pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # wipes settings and session data
```

The native app drags to Trash normally. See [Data directory](/bluemux/docs/data-directory/) for exactly what's stored under `~/.bluemux/`.
