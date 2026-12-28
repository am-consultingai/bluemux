---
title: Troubleshooting & FAQ
description: Common issues, quick answers, and the questions that come up most often.
eyebrow: Reference
permalink: /docs/troubleshooting/index.html
---
{% from "docs/callouts.njk" import callout %}

If something here doesn't match what you're seeing, please [open an issue](https://github.com/am-consultingai/bluemux/issues) with your platform, browser, and the relevant log file from `~/.bluemux/logs/`.

## Install & startup

### `tmux: command not found`

bluemux needs tmux 3.0+ on the host. Install it:

```bash
# macOS (Homebrew)
brew install tmux

# Ubuntu / Debian
sudo apt install tmux

# Fedora
sudo dnf install tmux
```

Verify with `tmux -V`. tmux 2.9+ technically passes the preflight check, but 3.0+ is what we test against.

### `node: command not found` or "Node.js 20 or newer"

Install Node 20 LTS or later. Check with `node -v`. The native macOS app bundles its own Node, so this only applies to the `npx` / `npm install -g` paths.

### "bluemux is already running (pid=…, http://localhost:…)"

Another bluemux process is alive, though it may be too busy to answer. Either use that one (open the printed URL) or stop it first:

```bash
# find it
ps aux | grep bluemux

# or just kill it via the lock file
kill $(jq -r .pid ~/.bluemux/pmux.lock)
```

### Stale lock — refuses to start, but no process is running

`~/.bluemux/pmux.lock` is left behind. Remove it:

```bash
rm ~/.bluemux/pmux.lock*
```

If you ever ran bluemux with `sudo`, the file may be owned by root — `sudo rm` it once.

### `Port 28022 is already in use.`

Another process owns `28022`. The server does not start, so that the browser, the hooks and the CLI never end up on different servers. To pick another port:

```bash
PORT=9000 bluemux
```

Find what's holding `28022` with `lsof -iTCP:28022 -sTCP:LISTEN -n -P`.

### Does it work on Windows?

**Not officially.** bluemux relies on `node-pty` and tmux, neither of which run natively on Windows. WSL2 usually works (you're effectively on Linux at that point) but it's outside our test matrix.

## Sessions & restore

### Closing the browser killed everything

It shouldn't — tmux holds every shell open on the server. If a refresh doesn't bring tabs back:

1. Check that the server is still running (`http://localhost:28022/api/health`).
2. Check that the tmux sessions exist: `tmux -L bluemux ls`.
3. Look at `~/.bluemux/logs/bluemux.YYYY-MM-DD.N.log` for errors from `restore`.

If tmux says "no server running", the host rebooted or something killed tmux. Sessions are gone, but the layout (workspaces, tabs, working directories) is preserved in `~/.bluemux/workspaces/{wsId}/layout.json` and gets re-launched on the next bluemux start.

### A Claude session won't resume

After a reboot, bluemux offers the conversations that were open, not one you had left before. If the corresponding `~/.claude/projects/.../sessionId.jsonl` no longer exists (deleted or archived), the conversation isn't listed; start a new one. A greyed-out entry says why it can't be restored: its folder no longer exists, or it is already running somewhere else.

### My tabs all show "unknown"

`unknown` means a tab was `busy` before a server restart and recovery is still in progress. `resolveUnknown` runs in the background and confirms `idle` (Claude exited) or `ready-for-review` (final assistant message present). If a tab is stuck in `unknown` for more than ten minutes, the **busy stuck safety net** silently flips it to `idle`. See [STATUS.md](https://github.com/am-consultingai/bluemux/blob/main/docs/STATUS.md) for the full state machine.

## Browser & UI

### Web Push notifications never fire

Walk through this checklist:

1. **iOS Safari ≥ 16.4 only.** Earlier iOS doesn't have Web Push at all.
2. **Must be a PWA on iOS.** Tap **Share → Add to Home Screen** first; push won't fire from a regular Safari tab.
3. **HTTPS required.** Self-signed certs do not work — Web Push silently refuses to register. Use Tailscale Serve (free Let's Encrypt) or a real domain behind Nginx / Caddy.
4. **Notification permission granted.** **Settings → Notification → On** in bluemux *and* the browser-level permission must both be allowed.
5. **Subscriptions exist.** `~/.bluemux/push-subscriptions.json` should have an entry for the device. If empty, re-grant permission.

See [Browser support](/bluemux/docs/browser-support/) for the full compatibility matrix.

### iOS Safari 16.4+ but still no notifications

Some iOS versions lose the subscription after a long PWA-closed period. Open the PWA, deny then re-grant notification permission, and check `push-subscriptions.json` again.

### Safari private window doesn't persist anything

IndexedDB is disabled in Safari 17+ private windows, so the workspace cache won't survive a restart. Use a regular window.

### Mobile terminal disappears after backgrounding

iOS Safari tears down the WebSocket after about 30 s of being backgrounded. tmux keeps the actual session alive — when you return to the tab, bluemux reconnects and re-renders. This is iOS, not us.

### Firefox + Tailscale serve = certificate warning

If your tailnet uses a custom domain that isn't `*.ts.net`, Firefox is pickier about HTTPS trust than Chrome. Accept the certificate once and it sticks.

### "Browser too old" or features missing

Run **Settings → Browser check** for a per-API report. Anything below the minimums in [Browser support](/bluemux/docs/browser-support/) loses features gracefully but isn't supported.

## Network & remote access

### Can I expose bluemux to the internet?

You can, but always over HTTPS. Recommended:

1. **Tailscale Serve** — `tailscale serve --bg 28022` gives WireGuard encryption + automatic certificates. No port forwarding needed.
2. **Reverse proxy** — Nginx / Caddy / Traefik. Make sure to forward the `Upgrade` and `Connection` headers, otherwise WebSockets break.

Plain HTTP over the open internet is a bad idea — the auth cookie is HMAC-signed but the WebSocket payloads (terminal bytes!) aren't encrypted.

### Other devices on my LAN can't reach bluemux

By default bluemux only allows localhost. Open up access via env or in-app settings:

```bash
HOST=lan,localhost bluemux       # LAN-friendly
HOST=tailscale,localhost bluemux # tailnet-friendly
HOST=all bluemux                 # everything
```

Or **Settings → Network access** in the app, which writes to `~/.bluemux/config.json`. (When `HOST` is set via env, that field is locked.) See [Ports & env vars](/bluemux/docs/ports-env-vars/) for keyword and CIDR syntax.

### Reverse-proxy WebSocket issues

If `/api/terminal` connects then drops immediately, the proxy is stripping `Upgrade` / `Connection` headers. Minimal Nginx:

```nginx
location / {
  proxy_pass http://127.0.0.1:28022;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $http_host;
  proxy_set_header X-Forwarded-For $remote_addr;
}
```

If pages load but saving, logging in or terminals fail with **403**, the proxy doesn't pass on the address in your browser. bluemux refuses requests from other sites and logs both addresses (`refused a request from another site`). `Host $http_host` as above fixes it.

Caddy: WebSocket forwarding is the default; just `reverse_proxy 127.0.0.1:28022`.

## Data & storage

### Where is my data?

Everything is local under `~/.bluemux/`. Nothing leaves your machine. The login password is a scrypt hash in `config.json`. See [Data directory](/bluemux/docs/data-directory/) for the full layout.

### I forgot my password

Delete `~/.bluemux/config.json` and restart. Onboarding starts over. Workspaces, layouts, and history are kept (they're separate files).

### bluemux doesn't start: `config.json is damaged`

bluemux doesn't guess, because a missing password would open the setup to everybody. Repair `~/.bluemux/config.json`, or move it away to go through the setup again.

### Tab indicator stuck on "busy" forever

If Claude was killed, bluemux notices within about a minute and clears the status. In a Codex tab this can occasionally take up to ten minutes; if you'd rather not wait, close the tab and open a new one. For root-cause investigation, run with `LOG_LEVELS=hooks=debug,status=debug`.

### Does it conflict with my existing tmux config?

No. bluemux runs an isolated tmux on a dedicated socket (`-L bluemux`) with its own config (`src/config/tmux.conf`). Your `~/.tmux.conf` and any existing tmux sessions are untouched.

## Cost & usage

### Does bluemux save me money?

It doesn't directly. What it does is **make usage transparent**: today / month / per-project cost, per-model token breakdowns, and 5h / 7d rate-limit countdowns are all on one screen so you can pace yourself before you hit a wall.

### Is bluemux itself paid?

No. bluemux is MIT-licensed open source. Claude Code usage is billed by Anthropic separately.

### Is my data sent anywhere?

No. bluemux is fully self-hosted. The only network calls it makes are to your local Claude CLI (which talks to Anthropic on its own) and the version check via `update-notifier` on launch. Disable the version check with `NO_UPDATE_NOTIFIER=1`.

## What's next

- **[Browser support](/bluemux/docs/browser-support/)** — detailed compatibility matrix and known browser quirks.
- **[Data directory](/bluemux/docs/data-directory/)** — what each file does and what's safe to delete.
- **[Architecture](/bluemux/docs/architecture/)** — how the parts fit together when something needs deeper digging.
