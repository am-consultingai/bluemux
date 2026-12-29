# bluemux

> Based on [purplemux](https://github.com/subicura/purplemux) by subicura (MIT).

**Claude Code and Codex, many tasks at once. Faster.**

Every session on a single screen. Uninterrupted, even on your phone.

English | <a href="README.ko.md">한국어</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.de.md">Deutsch</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.ru.md">Русский</a> | <a href="README.pt-BR.md">Português (Brasil)</a> | <a href="README.tr.md">Türkçe</a>

![bluemux](docs/images/screenshot.png)

![bluemux mobile](docs/images/screenshot-mobile.png)

## Install

On Linux, macOS, or Windows with WSL, in a terminal:

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux
~/bluemux/setup.sh
```

Then open [http://localhost:28022](http://localhost:28022), or "bluemux" from the Windows Start menu. Done.

The script checks your computer first and says what to fix. It needs no administrator rights, except to install tmux if that is missing, and then it asks. If your Node.js is missing or too old, bluemux gets its own copy and yours stays as it is. Details: [Install details](#install-details).

> bluemux isn't on npm. Don't install a package of that name.

## Why bluemux

- **Multi-session dashboard** — See working/needs-input status for every Claude Code and Codex session at a glance
- **Rate limit monitoring** — 5-hour / 7-day remaining usage with reset countdown
- **Push notifications** — Desktop and mobile alerts when a task finishes or needs input
- **Mobile & multi-device** — Reach the same session from a phone, tablet, or another desktop
- **Works with the Claude you already use** — Type `claude` in any terminal tab and bluemux shows its status and notifies you

Plus

- **Uninterrupted sessions** — Built on tmux. Close the browser and everything stays put. Reconnect and your tabs, panels, and directories are exactly where you left them
- **Self-hosted & open source** — Code and session data never leave your machine. No external servers
- **Encrypted remote access** — HTTPS from anywhere via Tailscale

## What bluemux adds to purplemux

bluemux started from purplemux and has everything it had. These are the main additions:

**Know who needs you**

- **Claude in ordinary terminal tabs** — Type `claude` anywhere and its status shows. There is no special Claude tab
- **Badges on workspaces** — "2 working", "1 needs you", "1 finished", also on collapsed groups
- **Questions count** — A reply that ends with a question shows as "needs you" until you answer it, even if you looked at it already
- **Finished stays until you've seen it** — A tab that is merely open doesn't clear its badge. A click or a key in it does
- **Context and tokens** — How full Claude's context is, on tabs and workspaces, and what each session used

**Nothing gets lost**

- **Restore after a reboot** — bluemux saves each tab's folder and conversation, and asks which ones to reopen
- **Starts with the computer** — On Linux, macOS and Windows with WSL. A restart of bluemux leaves your terminals running
- **One server at a time** — A second one can't start by accident and overwrite the first one's data

**Less friction**

- **Two workspaces side by side** — Right-click a workspace, then "Move to right". Each side keeps its own tabs and panes
- **Several windows** — "Open in new window" in the same menu. Each window stays on its own workspace
- **Scroll handle** — At the right edge of a terminal, also in Claude's full-screen mode
- **One name** — A workspace, its tab and the Claude in it share a name. Rename one of them, and the others follow
- **Remote Control** — Claude starts with it, so you can go on in the Claude app. It can be turned off
- **Click a path to open the file** — Also Windows paths, and paths that Claude broke onto two lines. Scripts and programs are only shown in their folder, never run
- **New-workspace dialog** — Completes folders with Tab, remembers recent ones, and opens Claude there
- **Group boxes** — You see at a glance which workspaces belong together
- **Paste with Ctrl+V** — On Linux and Windows, including images for Claude
- **Windows Start menu** — Opens bluemux in a window of its own, and wakes WSL if it is asleep

**Faster and safer**

- **Quick tab switches** — Recent terminals stay connected
- **Statistics don't slow you down** — They are computed in the background, and read only what is new
- **Correct cost estimates** — With the prices of the current Claude models
- **No password on your own computer** — If you choose so. Requests from other websites are refused either way

## How it differs from the official Remote Control

> The official Remote Control focuses on single-session remote control. Use bluemux when you need multi-session management, push notifications, and persistent sessions. You can use both together.

## Features

### Terminal

- **Split panels** — Horizontal / vertical splits, drag to resize
- **Tab management** — Multiple tabs, drag to reorder, auto titles from process names
- **Keyboard shortcuts** — Splits, tab switching, focus movement
- **Terminal themes** — Dark / light mode, multiple color themes
- **Workspaces & groups** — Save and restore panel layouts, tabs, and working directories. Organize workspaces into groups with drag-and-drop
- **Git workflow** — Side-by-side / line-by-line diff with syntax highlighting, inline hunk expansion, and a paginated history tab. Fetch / pull / push from the panel with ahead/behind indicators — if sync fails (dirty worktree, conflicts), Ask Claude or Codex in one click
- **Web browser panel** — Embedded browser for checking dev output (Electron). Drive it from the `bluemux` CLI and switch viewports with a built-in device emulator
- **Agents** — Start Claude, Codex, or a combined session list from the new-tab menu

### Claude Code and Codex integration

- **Real-time status** — Working / needs-input indicators with session switching
- **Claude in terminal tabs** — Its own interface, with status on tabs and workspaces, however you start it
- **Codex tabs** — A chat view with messages, tool calls, and permission prompts, on top of the same terminal
- **Session list** — Browse and resume recent Claude and Codex sessions from one combined view
- **One-click resume** — Restart a paused Claude or Codex session directly from the browser
- **Restore after a reboot** — Asks which of the open Claude conversations to restore, all or some
- **Input bar for Codex** — Quick prompts, attachments, and message history
- **Usage analytics** — Claude + Codex tokens, cost, per-project breakdowns, and daily AI reports
- **Rate limits** — 5-hour / 7-day remaining usage with reset countdown for supported providers

### Mobile & accessibility

- **Responsive UI** — The full terminal on phones and tablets
- **PWA** — Add to home screen for a native-app feel
- **Web Push** — Receive notifications even after closing the tab
- **Multi-device sync** — Workspace changes reflected in real time
- **Tailscale** — HTTPS access from outside via a WireGuard-encrypted tunnel
- **Password authentication** — scrypt hashing, safe even when exposed externally
- **Multilingual** — 11 languages including 한국어, English, 日本語, 中文

## Supported platforms

| Platform | Status | Notes |
|---|---|---|
| Linux (x64 / ARM64) | ✅ | With systemd, it starts with the computer. Not on Alpine |
| Windows 10 / 11 | ✅ | In WSL 2, with a Start menu entry. Not without WSL |
| macOS (Apple Silicon / Intel) | ✅ | Starts when you log in |

## Install details

### Requirements

`setup.sh` checks all of this. To only check: `./setup.sh --check`

- Linux, macOS 13+, or Windows 10 / 11 with WSL 2
- [tmux](https://github.com/tmux/tmux) 3.0+
- About 3 GB of disk space
- systemd, to start with the computer on Linux and in WSL. Current Ubuntu versions have it

You don't need Node.js or pnpm. If yours don't fit, `setup.sh` puts its own copies in `~/.local/share/bluemux`.

**Windows without WSL yet:** open PowerShell, run `wsl --install`, restart Windows, open "Ubuntu" from the Start menu once, and run the two install commands there.

Required for Claude. Install Claude Code and sign in before starting it:

```bash
curl -fsSL https://claude.ai/install.sh | bash
# or, with Homebrew latest channel
brew install --cask claude-code@latest
```

Optional for Codex tabs. Install Codex CLI and sign in before starting a Codex tab:

```bash
npm i -g @openai/codex
# or
brew install --cask codex
```

### Setup options

| Command | What it does |
|---|---|
| `./setup.sh` | Checks, builds, installs, and starts bluemux |
| `./setup.sh --not-install` | Checks and builds only. Nothing starts with the computer |
| `./setup.sh --check` | Checks only |
| `./setup.sh --port 9000` | Uses another port |
| `./setup.sh --yes` | Installs tmux without asking |

Update: `cd ~/bluemux && git pull && ./setup.sh`. Your terminals keep running.

Remove: `bluemux service uninstall`, and on Windows `bluemux shortcut uninstall`, or uninstall bluemux in the Windows settings. Your data stays in `~/.bluemux`.

### CLI examples

```bash
bluemux tab create -w WS -t codex-cli -n "fix auth"
bluemux tab create -w WS -t agent-sessions
```

### Develop

Needs Node.js 22.13+ and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev
```

#### Korean input in Safari

Safari can compose Korean by replacing text (`insertReplacementText`) without
standard composition events. With xterm.js 6.0, this can send only the initial
jamo of a syllable. The terminal includes a WebKit-only compatibility handler
that previews the pending syllable and commits it once when typing continues,
a control key is pressed, or focus leaves the terminal. Standard composition
events still use xterm's input handling.

Run `pnpm test`, `pnpm tsc --noEmit`, and `pnpm lint` before building. An optional
browser regression script replays input, deletion, rollover, paste, and focus
events in Chromium and WebKit using a locally available Playwright installation:

```bash
PLAYWRIGHT_MODULE_PATH=/absolute/path/to/playwright node scripts/test-terminal-hangul.cjs
```

Install Chromium and WebKit through that Playwright installation first. The
script uses isolated terminal instances and does not connect to live sessions.
It verifies DOM event handling, not the operating system's IME. After `pnpm build`
and restarting the server with the new build, reload Safari and manually check
`안녕하세요`, `했어요`, Backspace, Space, and Enter. Building from a separate
checkout/export avoids replacing `.next` files underneath a running server;
keep the previous build for rollback. The Electron app needs its own rebuilt
release.

#### Log level

Set the overall level with `LOG_LEVEL` (default `info`).

```bash
LOG_LEVEL=debug pnpm dev
```

To enable specific modules only, list `module=level` pairs in `LOG_LEVELS`, separated by commas. Available levels: `trace` / `debug` / `info` / `warn` / `error` / `fatal`.

```bash
# Trace only Claude Code hook behavior at debug
LOG_LEVELS=hooks=debug pnpm dev

# Multiple modules at once
LOG_LEVELS=hooks=debug,status=warn pnpm dev
```

Modules not listed in `LOG_LEVELS` fall back to `LOG_LEVEL`.

## Remote access (Tailscale Serve)

```bash
tailscale serve --bg 28022
```

Access at `https://<machine>.<tailnet>.ts.net`. To disable:

```bash
tailscale serve --bg off 28022
```

## Security

### Password

Set a password on first access. It is hashed with scrypt and stored in `~/.bluemux/config.json`.

To reset, delete `~/.bluemux/config.json` and restart — the onboarding screen will appear again.

### HTTPS

The default is HTTP. Always use HTTPS when exposing the app externally:

- **Tailscale Serve** — WireGuard encryption with automatic certificates
- **Nginx / Caddy** — Must forward WebSocket upgrade headers (`Upgrade`, `Connection`)

### Data directory (`~/.bluemux/`)

| File | Description |
|---|---|
| `config.json` | Authentication (hashed) and app settings |
| `workspaces.json` | Workspace layouts, tabs, directories |
| `vapid-keys.json` | Web Push VAPID keys (auto-generated) |
| `push-subscriptions.json` | Push subscription data |
| `hooks/` | User-defined hooks |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Browser                                                    │
│  ┌───────────┐ ┌───────────┐ ┌──────────┐ ┌─────────────┐   │
│  │  xterm.js │ │ Chat view │ │ Status   │ │ Multi-device│   │
│  │  Terminal │ │ (Codex)   │ │          │ │ Sync        │   │
│  └─────┬─────┘ └─────┬─────┘ └────┬─────┘ └──────┬──────┘   │
└────────┼─────────────┼────────────┼──────────────┼──────────┘
         │ws           │ws          │ws            │ws
         │/terminal    │/timeline   │/status       │/sync
         ▼             ▼            ▼              ▼
┌─────────────────────────────────────────────────────────────┐
│  Node.js Server (:28022)                                     │
│  ┌──────────┐  ┌───────────────┐  ┌─────────────────────┐   │
│  │ node-pty │  │ JSONL Watcher │  │ Status Manager      │   │
│  │ PTY↔WS   │  │ File watch →  │  │ Session files +     │   │
│  │ Binary   │  │ Parse → Send  │  │ hooks               │   │
│  └────┬─────┘  └───────┬───────┘  └──────────┬──────────┘   │
└───────┼────────────────┼─────────────────────┼──────────────┘
        ▼                ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│  System                                                     │
│  tmux (bluemux socket)        Agent CLIs                    │
│  ┌────────┐ ┌────────┐       ┌────────────────────────────┐ │
│  │Session1│ │Session2│  ...  │ Claude Code                │ │
│  │ (shell)│ │ (shell)│       │   ~/.claude/projects/*.jsonl │ │
│  └────────┘ └────────┘       │ Codex                      │ │
│                              │   ~/.codex/sessions/*.jsonl │ │
│                              └────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

**Terminal I/O** — xterm.js connects to node-pty via WebSocket; node-pty attaches to tmux sessions. A binary protocol handles stdin/stdout/resize with backpressure control.

**Status detection** — For Claude, bluemux reads the session files that Claude Code writes under `~/.claude/sessions/`, so it also sees a `claude` you typed yourself. Older versions, and Codex, report through hooks. A check every 30–60 seconds repairs missed changes.

**Codex chat view** — Watches the JSONL session logs under `~/.codex/sessions/`, parses new lines on change, and streams structured entries to the browser.

**tmux isolation** — Uses a dedicated `bluemux` socket, completely separate from your existing tmux. No prefix key, no status bar.

**Auto recovery** — After a reboot, asks which of the open Claude conversations to restore, and continues them via `claude --resume {sessionId}`. Codex sessions can be resumed from the session list or with `codex resume {sessionId}`.

## License

[MIT](LICENSE)
