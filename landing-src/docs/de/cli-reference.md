---
title: CLI-Referenz
description: Jeder Subcommand und jedes Flag der bluemux- und pmux-Binaries.
eyebrow: Referenz
permalink: /de/docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

`bluemux` liefert zwei Wege, das Binary zu nutzen: als Server-Starter (`bluemux` / `bluemux start`) und als HTTP-API-Wrapper (`bluemux <subcommand>`), der mit einem laufenden Server redet. Der kurze Alias `pmux` ist identisch.

## Zwei Rollen, ein Binary

| Form | Was es tut |
|---|---|
| `bluemux` | Server starten. Genau wie `bluemux start`. |
| `bluemux <subcommand>` | Mit der CLI-HTTP-API eines laufenden Servers reden. |
| `pmux ...` | Alias für `bluemux ...`. |

Der Dispatcher in `bin/bluemux.js` schält das erste Argument ab: bekannte Subcommands routen zu `bin/cli.js`, alles andere (oder kein Argument) startet den Server.

## Server starten

```bash
bluemux              # Default
bluemux start        # dasselbe, explizit
PORT=9000 bluemux    # Custom-Port
HOST=all bluemux     # überall binden
```

Siehe [Ports & Umgebungsvariablen](/bluemux/de/docs/ports-env-vars/) für die volle Env-Oberfläche.

Der Server gibt seine gebundenen URLs, den Modus und den Auth-Status aus:

```
  ⚡ bluemux  v0.x.x
  ➜  Verfügbar auf:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Modus:  production
  ➜  Auth:   konfiguriert
```

Ist `28022` schon belegt, beendet sich der Server mit einem Fehler.

## Subcommands

Alle Subcommands außer `service` brauchen einen laufenden Server. Sie lesen den Port aus `~/.bluemux/port` und das Auth-Token aus `~/.bluemux/cli-token`, beide werden beim Server-Start automatisch geschrieben.

| Befehl | Zweck |
|---|---|
| `bluemux workspaces` | Workspaces auflisten |
| `bluemux tab list [-w WS]` | Tabs auflisten (optional auf einen Workspace beschränkt) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | Neuen Tab erstellen |
| `bluemux tab send -w WS TAB_ID CONTENT...` | Eingabe an einen Tab senden |
| `bluemux tab status -w WS TAB_ID` | Status eines Tabs inspizieren |
| `bluemux tab result -w WS TAB_ID` | Aktuellen Inhalt des Tab-Panels erfassen |
| `bluemux tab close -w WS TAB_ID` | Tab schließen |
| `bluemux tab browser ...` | Einen `web-browser`-Tab steuern (nur Electron) |
| `bluemux api-guide` | Vollständige HTTP-API-Referenz drucken |
| `bluemux service install \| uninstall \| status` | [bluemux mit dem Computer starten](/bluemux/de/docs/installation/#beim-booten-starten) (Linux mit systemd, WSL) |
| `bluemux help` | Nutzung anzeigen |

Output ist JSON, sofern nicht anders angegeben. `--workspace` und `-w` sind austauschbar.

### `tab create`-Panel-Typen

Das `-t` / `--type`-Flag wählt den Panel-Typ. Gültige Werte:

| Wert | Panel |
|---|---|
| `terminal` | Plain-Shell |
| `claude-code` | Terminal-Tab mit bereits laufendem `claude` |
| `codex-cli` | Codex-Tab |
| `agent-sessions` | Liste der letzten Claude- und Codex-Sessions |
| `web-browser` | Eingebetteter Browser (nur Electron) |
| `diff` | Git-Diff-Panel |

Ohne `-t` bekommst du ein Plain-Terminal.

### `tab browser`-Subcommands

Diese funktionieren nur, wenn der Panel-Typ des Tabs `web-browser` ist, und nur in der macOS-Electron-App — sonst gibt die Bridge 503 zurück.

| Subcommand | Was es zurückgibt |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | aktuelle URL + Page-Titel |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG. Mit `-o` auf Disk speichern; ohne, gibt base64 zurück. `--full` erfasst die ganze Seite. |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | letzte Console-Einträge (Ringbuffer, 500 Einträge) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | letzte Netzwerk-Einträge; `--request ID` holt einen Body |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | wertet einen JS-Ausdruck aus und serialisiert das Ergebnis |

## Beispiele

```bash
# Finde deinen Workspace
bluemux workspaces

# Starte Claude in einem neuen Tab im Workspace ws-MMKl07
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# Schick einen Prompt (TAB_ID kommt aus `tab list`)
bluemux tab send -w ws-MMKl07 tb-abc "Refactor src/lib/auth.ts to remove the cookie path"

# Status beobachten
bluemux tab status -w ws-MMKl07 tb-abc

# Snapshot des Panels
bluemux tab result -w ws-MMKl07 tb-abc

# Full-Page-Screenshot eines Web-Browser-Tabs
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## Authentifizierung

Jeder Subcommand sendet `x-pmux-token: $(cat ~/.bluemux/cli-token)` und wird server-seitig via `timingSafeEqual` verifiziert. Die Datei `~/.bluemux/cli-token` wird beim ersten Server-Start mit `randomBytes(32)` generiert und mit Mode `0600` gespeichert.

Wenn du die CLI aus einer anderen Shell oder einem Skript betreiben musst, das `~/.bluemux/` nicht sehen kann, setz stattdessen die Env-Variablen:

| Variable | Default | Effekt |
|---|---|---|
| `PMUX_PORT` | Inhalt von `~/.bluemux/port` | Port, mit dem die CLI redet |
| `PMUX_TOKEN` | Inhalt von `~/.bluemux/cli-token` | Bearer-Token, gesendet als `x-pmux-token` |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
Das CLI-Token gewährt vollen Server-Zugriff. Behandle es wie ein Passwort. Klebe es nicht in Chats, committe es nicht und exponiere es nicht als Build-Env-Var. Rotieren durch Löschen von `~/.bluemux/cli-token` und Server-Restart.
{% endcall %}

## update-notifier

`bluemux` prüft beim Start (via `update-notifier`) npm auf eine neuere Version und druckt ein Banner, falls eine existiert. Deaktiviere mit `NO_UPDATE_NOTIFIER=1` oder einer der [Standard-`update-notifier`-Opt-outs](https://github.com/yeoman/update-notifier#user-settings).

## Vollständige HTTP-API

`bluemux api-guide` druckt die vollständige HTTP-API-Referenz für jeden `/api/cli/*`-Endpunkt, inklusive Request-Bodies und Response-Shapes — nützlich, wenn du bluemux direkt aus `curl` oder einer anderen Runtime ansteuern willst.

## Wie es weitergeht

- **[Ports & Umgebungsvariablen](/bluemux/de/docs/ports-env-vars/)** — `PMUX_PORT` / `PMUX_TOKEN` in der breiteren Env-Oberfläche.
- **[Architektur](/bluemux/de/docs/architecture/)** — womit die CLI tatsächlich redet.
- **[Troubleshooting](/bluemux/de/docs/troubleshooting/)** — wenn die CLI „läuft der Server?" sagt.
