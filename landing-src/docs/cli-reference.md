---
title: CLI reference
description: Every subcommand and flag of the bluemux and pmux binaries.
eyebrow: Reference
permalink: /docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

`bluemux` ships with two ways to use the binary: as a server starter (`bluemux` / `bluemux start`) and as an HTTP API wrapper (`bluemux <subcommand>`) that talks to a running server. The short alias `pmux` is identical.

## Two roles, one binary

| Form | What it does |
|---|---|
| `bluemux` | Start the server. Same as `bluemux start`. |
| `bluemux <subcommand>` | Talk to a running server's CLI HTTP API. |
| `pmux ...` | Alias for `bluemux ...`. |

The dispatcher in `bin/bluemux.js` peels off the first argument: known subcommands route to `bin/cli.js`, anything else (or no argument) launches the server.

## Starting the server

```bash
bluemux              # default
bluemux start        # same thing, explicit
PORT=9000 bluemux    # custom port
HOST=all bluemux     # bind everywhere
```

See [Ports & env vars](/bluemux/docs/ports-env-vars/) for the full env surface.

The server prints its bound URLs, mode, and auth status:

```
  ⚡ bluemux  v0.x.x
  ➜  Available on:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Mode:   production
  ➜  Auth:   configured
```

If `28022` is already in use the server exits with an error.

## Subcommands

All subcommands except `service` require a running server. They read the port from `~/.bluemux/port` and the auth token from `~/.bluemux/cli-token`, both written automatically at server startup.

| Command | Purpose |
|---|---|
| `bluemux workspaces` | List workspaces |
| `bluemux tab list [-w WS]` | List tabs (optionally scoped to a workspace) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | Create a new tab |
| `bluemux tab send -w WS TAB_ID CONTENT...` | Send input to a tab |
| `bluemux tab status -w WS TAB_ID` | Inspect a tab's status |
| `bluemux tab result -w WS TAB_ID` | Capture the tab pane's current content |
| `bluemux tab close -w WS TAB_ID` | Close a tab |
| `bluemux tab browser ...` | Drive a `web-browser` tab (Electron only) |
| `bluemux api-guide` | Print the full HTTP API reference |
| `bluemux service install \| uninstall \| status` | [Start bluemux with the computer](/bluemux/docs/installation/#start-on-boot) (Linux with systemd, WSL) |
| `bluemux help` | Show usage |

Output is JSON unless noted. `--workspace` and `-w` are interchangeable.

### `tab create` panel types

The `-t` / `--type` flag picks the panel type. Valid values:

| Value | Panel |
|---|---|
| `terminal` | Plain shell |
| `claude-code` | Terminal tab with `claude` already running |
| `codex-cli` | Codex tab |
| `agent-sessions` | List of recent Claude and Codex sessions |
| `web-browser` | Embedded browser (Electron only) |
| `diff` | Git diff panel |

Without `-t`, you get a plain terminal.

### `tab browser` subcommands

These only work when the tab's panel type is `web-browser`, and only in the macOS Electron app — the bridge returns 503 otherwise.

| Subcommand | What it returns |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | Current URL + page title |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG. With `-o` saves to disk; without, returns base64. `--full` captures the full page. |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | Recent console entries (ring buffer, 500 entries) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | Recent network entries; `--request ID` fetches one body |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | Evaluate a JS expression and serialize the result |

## Examples

```bash
# Find your workspace
bluemux workspaces

# Start Claude in a new tab of workspace ws-MMKl07
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# Send a prompt to it (TAB_ID comes from `tab list`)
bluemux tab send -w ws-MMKl07 tb-abc "Refactor src/lib/auth.ts to remove the cookie path"

# Watch its state
bluemux tab status -w ws-MMKl07 tb-abc

# Snapshot the pane
bluemux tab result -w ws-MMKl07 tb-abc

# Screenshot a web-browser tab full-page
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## Authentication

Every subcommand sends `x-pmux-token: $(cat ~/.bluemux/cli-token)` and is verified server-side via `timingSafeEqual`. The `~/.bluemux/cli-token` file is generated on first server start with `randomBytes(32)` and stored mode `0600`.

If you need to drive the CLI from another shell or a script that can't see `~/.bluemux/`, set the env vars instead:

| Variable | Default | Effect |
|---|---|---|
| `PMUX_PORT` | contents of `~/.bluemux/port` | Port the CLI talks to |
| `PMUX_TOKEN` | contents of `~/.bluemux/cli-token` | Bearer token sent as `x-pmux-token` |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
The CLI token grants full server access. Treat it like a password. Don't paste it into chat, commit it, or expose it as a build env var. Rotate by deleting `~/.bluemux/cli-token` and restarting the server.
{% endcall %}

## update-notifier

`bluemux` checks npm for a newer version on every launch (via `update-notifier`) and prints a banner if one exists. Disable with `NO_UPDATE_NOTIFIER=1` or any of the [standard `update-notifier` opt-outs](https://github.com/yeoman/update-notifier#user-settings).

## Full HTTP API

`bluemux api-guide` prints the complete HTTP API reference for every `/api/cli/*` endpoint, including request bodies and response shapes — useful when you want to drive bluemux directly from `curl` or another runtime.

## What's next

- **[Ports & env vars](/bluemux/docs/ports-env-vars/)** — `PMUX_PORT` / `PMUX_TOKEN` in the broader env surface.
- **[Architecture](/bluemux/docs/architecture/)** — what the CLI is actually talking to.
- **[Troubleshooting](/bluemux/docs/troubleshooting/)** — when the CLI says "is the server running?".
