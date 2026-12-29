---
title: Security & auth
description: How bluemux protects your dashboard — scrypt-hashed password, local-only data, and HTTPS for external access.
eyebrow: Mobile & Remote
permalink: /docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux is self-hosted and stays on your machine. There are no external servers, no telemetry, and no cloud account. Everything below describes the few pieces that actually guard your dashboard.

## Password setup

The first time you open bluemux at `localhost`, the onboarding screen lets you choose between a password and [no password on this computer](#no-password-on-this-computer). At other addresses it always asks for a password. After you pick one:

- The password is hashed with **scrypt** (random 16-byte salt, 64-byte derived key).
- The hash is written to `~/.bluemux/config.json` as `scrypt:{salt}:{hash}` — the plaintext is never stored.
- A separate `authSecret` (random hex) is generated and stored alongside it. bluemux uses it to sign the session cookie issued after login.

Subsequent visits show a login screen that verifies your password with `crypto.timingSafeEqual` against the stored hash.

{% call callout('note', 'Password length') %}
The minimum is short (4 characters) so localhost-only setups aren't annoying. If you expose bluemux to a tailnet — or anywhere else — pick something stronger. Failed logins are rate-limited to 16 attempts per 15 minutes per process.
{% endcall %}

## No password on this computer

If you only use bluemux on the computer it runs on, you can do without a password: choose **Only on this computer, without a password** at the first start, or switch on **Settings → Auth → No Password on This Computer** later. Pages opened at `localhost` or `127.0.0.1` then sign in by themselves.

- **Anybody who can use this computer** can open bluemux and its terminals, including other users logged in to it.
- **Other devices** still need a password. If you haven't set one, they can't get in, and bluemux can't be opened to the network until you do. A password you already have stays, and is only asked for at other addresses.

{% call callout('warning', 'Not with a tunnel or a reverse proxy') %}
Requests that come through a tunnel or a proxy on the same computer look like your own. bluemux recognizes most of them by the headers they add and asks for the password, but one that adds none and passes on `localhost` as the address would let everybody in.
{% endcall %}

Locked out, for example because `localhost` isn't available to you? Start bluemux once with `INIT_PASSWORD=<a password>` in the environment. It accepts that password until the next start, so you can set one in the settings. If you get in from another device, add `HOST=tailscale` or `HOST=lan`.

## Resetting the password

Forgot it? You only need shell access to the host:

```bash
rm ~/.bluemux/config.json
```

Restart bluemux (`pnpm start`, `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh`, or whichever way you launched it) and the onboarding screen reappears so you can pick a new password.

This wipes other settings stored in the same file (theme, locale, font size, notifications toggle, etc.). Your workspaces and tabs live in `workspaces.json` and the `workspaces/` directory, so layouts are unaffected.

## Requests from other sites

Your browser also sends the session cookie when a page on another port of the same computer calls bluemux. So bluemux checks where a request comes from: WebSockets and everything that changes something are only accepted from bluemux's own pages. The CLI and the hooks use a token instead.

Other sites can't show bluemux inside their own pages (in a frame) either.

If a reverse proxy passes the host on without its port, as nginx's `$host` does, only the names are compared, and other services on the same name can get through. Use `$http_host`.

Until the setup is done, it works only when you open bluemux at `localhost`, an IP address or a `.ts.net` name. On a server started with `INIT_PASSWORD`, it works at any address, after you sign in with that password.

## Files opened from the terminal

What a terminal prints can't be trusted, so <kbd>Ctrl</kbd> + click opens only a fixed list of file types; anything that could run is just shown in its folder. Web pages (`html`) are on the list, and their scripts run in your browser like those of any page you downloaded. See [Editor integration](/bluemux/docs/editor-integration/).

## HTTPS for external access

The default bind is `localhost`, served over plain HTTP. That's fine on the same machine — but the moment you reach bluemux from another device, you should be on HTTPS.

- **Tailscale Serve** is the recommended path: WireGuard encryption plus automatic Let's Encrypt certs. See [Tailscale access](/bluemux/docs/tailscale/).
- **Reverse proxy** (Nginx, Caddy, etc.) works too, as long as you forward the WebSocket `Upgrade` and `Connection` headers and the original `Host`.

iOS Safari additionally requires HTTPS for PWA install and Web Push registration. See [PWA setup](/bluemux/docs/pwa-setup/) and [Web Push](/bluemux/docs/web-push/).

## What lives in `~/.bluemux/`

Everything is local. Permissions on sensitive files are `0600`.

| File | What it holds |
|---|---|
| `config.json` | scrypt password hash, session secret, app preferences |
| `workspaces.json` + `workspaces/` | workspace list and per-workspace pane/tab layouts |
| `vapid-keys.json` | Web Push VAPID keypair (auto-generated) |
| `push-subscriptions.json` | per-device push subscriptions |
| `cli-token` | shared token for hooks/CLI to talk to the local server |
| `pmux.lock` | single-instance lock (`pid`, `port`, `startedAt`, `procId`) |
| `logs/` | rolling pino log files |

For the full inventory and reset table, see the source-of-truth listing in [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md).

## No telemetry

bluemux makes no outbound requests on its own. The only network calls it initiates are:

- Web Push notifications you subscribed to, sent through the OS push services.
- Whatever the Claude CLI itself does — that's between you and Anthropic, not bluemux.

Code and session data never leave your machine.

## What's next

- **[Tailscale access](/bluemux/docs/tailscale/)** — the safe path to external HTTPS.
- **[PWA setup](/bluemux/docs/pwa-setup/)** — once auth is sorted, install on the home screen.
- **[Web Push notifications](/bluemux/docs/web-push/)** — background alerts.
