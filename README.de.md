# bluemux

**Claude Code und Codex, viele Aufgaben gleichzeitig. Schneller.**

Alle Sessions auf einem Bildschirm. Unterbrechungsfrei, auch auf dem Handy.

Deutsch | <a href="README.md">English</a> | <a href="README.ko.md">한국어</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.ru.md">Русский</a> | <a href="README.pt-BR.md">Português (Brasil)</a> | <a href="README.tr.md">Türkçe</a>

![bluemux](docs/images/screenshot.png)

![bluemux mobile](docs/images/screenshot-mobile.png)

## Installation

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux
~/bluemux/setup.sh
```

Öffne [http://localhost:28022](http://localhost:28022) im Browser. Fertig.

> Für Linux, macOS und Windows mit WSL 2. Das Skript prüft zuerst deinen Rechner und sagt, was fehlt. Ist Node.js zu alt oder nicht da, bekommt bluemux eine eigene Kopie. bluemux ist nicht auf npm: Installiere kein Paket mit diesem Namen.

Was bluemux gegenüber purplemux ergänzt, steht in der [englischen README](README.md#what-bluemux-adds-to-purplemux).

## Warum bluemux

- **Multi-Session-Dashboard** — Behalte „arbeitet / wartet auf Eingabe"-Status aller Claude-Code- und Codex-Sessions auf einen Blick im Überblick
- **Rate-Limit-Überwachung** — Restkontingent für 5 Stunden / 7 Tage samt Reset-Countdown
- **Push-Benachrichtigungen** — Desktop- und Mobile-Hinweise, wenn eine Aufgabe fertig ist oder Eingaben nötig sind
- **Mobil & geräteübergreifend** — Dieselbe Session vom Handy, Tablet oder einem anderen Desktop aus erreichen
- **Funktioniert mit dem Claude, das du schon nutzt** — Tippe `claude` in einem beliebigen Terminal-Tab, und bluemux zeigt den Status an und benachrichtigt dich

Außerdem

- **Unterbrechungsfreie Sessions** — Basiert auf tmux. Browser schließen, und alles bleibt wie es war. Beim Wiederverbinden sind Tabs, Panels und Verzeichnisse exakt dort, wo du aufgehört hast
- **Selbst gehostet & Open Source** — Code und Session-Daten verlassen deine Maschine nie. Keine externen Server
- **Verschlüsselter Fernzugriff** — HTTPS von überall über Tailscale

## Unterschied zur offiziellen Remote Control

> Die offizielle Remote Control konzentriert sich auf die Fernsteuerung einer einzelnen Session. bluemux ist das Richtige, wenn du Multi-Session-Management, Push-Benachrichtigungen und persistente Sessions brauchst.

## Funktionen

### Terminal

- **Panel-Splits** — Horizontal / vertikal frei teilen, Größe per Drag verändern
- **Tab-Management** — Mehrere Tabs, Reihenfolge per Drag, automatische Titel auf Basis der Prozessnamen
- **Tastenkürzel** — Splits, Tab-Wechsel, Fokusbewegung
- **Terminal-Themes** — Dark-/Light-Modus, mehrere Farbschemata
- **Workspaces & Gruppen** — Panel-Layouts, Tabs und Arbeitsverzeichnisse pro Workspace speichern und wiederherstellen. Workspaces per Drag-and-Drop in Gruppen organisieren
- **Git-Workflow** — Side-by-side / Line-by-line mit Syntax-Highlighting, Inline-Hunk-Erweiterung und ein paginierter Verlaufs-Tab. Fetch / Pull / Push direkt aus dem Panel (mit Ahead/Behind-Anzeige) — schlägt der Sync fehl (dirty worktree, Konflikte), per Klick Claude oder Codex fragen
- **Webbrowser-Panel** — Eingebetteter Browser neben dem Terminal zum Prüfen der Entwicklungsausgabe (Electron). Über die `bluemux`-CLI steuerbar, mit eingebautem Geräte-Emulator zum Umschalten der Viewports
- **Agenten** — Starte Claude, Codex oder eine kombinierte Session-Liste über das Neuer-Tab-Menü

### Claude-Code- und Codex-Integration

- **Echtzeit-Status** — „Arbeitet / wartet auf Eingabe"-Anzeigen, Wechsel zwischen Sessions
- **Claude in Terminal-Tabs** — Die eigene Oberfläche von Claude, mit Status an Tabs und Workspaces, egal wie du es startest
- **Codex-Tabs** — Eine Chat-Ansicht mit Nachrichten, Tool-Aufrufen und Berechtigungsanfragen, auf Basis desselben Terminals
- **Session-Liste** — Durchsuche und setze aktuelle Claude- und Codex-Sessions in einer kombinierten Ansicht fort
- **Ein-Klick-Resume** — Unterbrochene Claude- oder Codex-Sessions direkt im Browser wieder aufnehmen
- **Wiederherstellung nach einem Reboot** — Fragt, welche der offenen Claude-Konversationen wiederhergestellt werden sollen, alle oder nur einige
- **Eingabeleiste für Codex** — Schnell-Prompts, Anhänge und Nachrichtenverlauf
- **Nutzungsstatistik** — Claude + Codex Tokens, Kosten, Auswertung pro Projekt, tägliche KI-Berichte
- **Rate-Limits** — Restkontingent 5 Stunden / 7 Tage mit Reset-Countdown für unterstützte Provider

### Mobil & Zugänglichkeit

- **Responsive UI** — Das vollständige Terminal auf Handys und Tablets
- **PWA** — Zum Home-Bildschirm hinzufügen für ein natives App-Gefühl
- **Web Push** — Benachrichtigungen auch dann, wenn der Tab geschlossen ist
- **Multi-Device-Sync** — Workspace-Änderungen werden in Echtzeit übernommen
- **Tailscale** — HTTPS-Zugriff von außen über einen WireGuard-verschlüsselten Tunnel
- **Passwort-Authentifizierung** — scrypt-Hashing, sicher auch bei externer Exposition
- **Mehrsprachig** — 11 Sprachen inklusive 한국어, English, 日本語, 中文

## Unterstützte Plattformen

| Plattform | Status | Hinweise |
|---|---|---|
| macOS (Apple Silicon / Intel) | ✅ | |
| Linux | ✅ | |
| Windows | ✅ | In WSL 2, mit Eintrag im Startmenü |

## Installationsdetails

### Voraussetzungen

- Linux, macOS 13+ oder Windows 10 / 11 mit WSL 2
- [tmux](https://github.com/tmux/tmux)

Erforderlich für Claude. Installiere Claude Code und melde dich an, bevor du es startest:

```bash
curl -fsSL https://claude.ai/install.sh | bash
# oder mit dem Homebrew-Latest-Channel
brew install --cask claude-code@latest
```

Optional für Codex-Tabs. Installiere Codex CLI und melde dich an, bevor du einen Codex-Tab startest:

```bash
npm i -g @openai/codex
# oder
brew install --cask codex
```

### CLI-Beispiele

```bash
bluemux tab create -w WS -t codex-cli -n "fix auth"
bluemux tab create -w WS -t agent-sessions
```

### Aus dem Quellcode

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
./setup.sh --not-install
```

Entwicklungsmodus:

```bash
pnpm dev
```

#### Log-Level

Das Gesamt-Level wird über `LOG_LEVEL` (Standard `info`) eingestellt.

```bash
LOG_LEVEL=debug pnpm dev
```

Um nur bestimmte Module zu aktivieren, liste `modul=level`-Paare kommagetrennt in `LOG_LEVELS` auf. Verfügbare Level: `trace` / `debug` / `info` / `warn` / `error` / `fatal`.

```bash
# Nur das Verhalten der Claude-Code-Hooks auf debug verfolgen
LOG_LEVELS=hooks=debug pnpm dev

# Mehrere Module gleichzeitig
LOG_LEVELS=hooks=debug,status=warn pnpm dev
```

Module, die nicht in `LOG_LEVELS` stehen, verwenden den Wert von `LOG_LEVEL`.

## Externer Zugriff (Tailscale Serve)

```bash
tailscale serve --bg 28022
```

Zugriff über `https://<machine>.<tailnet>.ts.net`. Deaktivieren:

```bash
tailscale serve --bg off 28022
```

## Sicherheit

### Passwort

Beim ersten Zugriff legst du ein Passwort fest. Es wird mit scrypt gehasht und in `~/.bluemux/config.json` gespeichert.

Zum Zurücksetzen die Datei `~/.bluemux/config.json` löschen und neu starten — der Onboarding-Bildschirm erscheint wieder.

### HTTPS

Standard ist HTTP. Bei externer Erreichbarkeit unbedingt HTTPS verwenden:

- **Tailscale Serve** — WireGuard-Verschlüsselung plus automatische Zertifikate
- **Nginx / Caddy** — Muss die WebSocket-Upgrade-Header (`Upgrade`, `Connection`) weiterreichen

### Datenverzeichnis (`~/.bluemux/`)

| Datei | Beschreibung |
|---|---|
| `config.json` | Zugangsdaten (gehasht) und App-Einstellungen |
| `workspaces.json` | Workspace-Layouts, Tabs, Verzeichnisse |
| `vapid-keys.json` | Web-Push-VAPID-Schlüssel (automatisch generiert) |
| `push-subscriptions.json` | Push-Abonnementdaten |
| `hooks/` | Benutzerdefinierte Hooks |

## Architektur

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
│  tmux (purple socket)         Agent CLIs                    │
│  ┌────────┐ ┌────────┐       ┌────────────────────────────┐ │
│  │Session1│ │Session2│  ...  │ Claude Code                │ │
│  │ (shell)│ │ (shell)│       │   ~/.claude/projects/*.jsonl │ │
│  └────────┘ └────────┘       │ Codex                      │ │
│                              │   ~/.codex/sessions/*.jsonl │ │
│                              └────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

**Terminal-I/O** — xterm.js verbindet sich über WebSocket mit node-pty; node-pty hängt an tmux-Sessions. Ein Binärprotokoll übernimmt stdin/stdout/resize mit Backpressure-Kontrolle.

**Statuserkennung** — Bei Claude liest bluemux die Session-Dateien, die Claude Code unter `~/.claude/sessions/` schreibt, und sieht so auch ein `claude`, das du selbst eingetippt hast. Ältere Versionen und Codex melden sich über Hooks. Eine Prüfung alle 30–60 Sekunden holt verpasste Änderungen nach.

**Codex-Chat-Ansicht** — Überwacht die JSONL-Session-Logs unter `~/.codex/sessions/`, parst bei Änderungen neue Zeilen und streamt strukturierte Einträge an den Browser.

**tmux-Isolation** — Nutzt einen eigenen `purple`-Socket, vollständig getrennt von deinem bestehenden tmux. Kein Prefix-Key, keine Statusleiste.

**Auto-Recovery** — Nach einem Reboot fragt bluemux, welche der offenen Claude-Konversationen wiederhergestellt werden sollen, und setzt sie via `claude --resume {sessionId}` fort. Codex-Sessions lassen sich über die Session-Liste oder mit `codex resume {sessionId}` fortsetzen.

## License

[MIT](LICENSE)
