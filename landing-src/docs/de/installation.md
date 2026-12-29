---
title: Installation
description: Installationsoptionen — npx, global, native macOS-App oder aus dem Quellcode.
eyebrow: Erste Schritte
permalink: /de/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

Wenn dir `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` aus dem [Schnellstart](/bluemux/de/docs/quickstart/) gereicht hat, bist du fertig. Diese Seite ist für alle, die persistent installieren, eine Desktop-App haben oder aus dem Quellcode bauen wollen.

## Voraussetzungen

- **macOS 13+ oder Linux** — Windows wird nicht unterstützt. WSL2 funktioniert meistens, ist aber außerhalb unserer Test-Matrix.
- **[Node.js](https://nodejs.org) 20 oder neuer** — prüfe mit `node -v`.
- **[tmux](https://github.com/tmux/tmux)** — beliebige Version ab 3.0.

## Installationsmethoden

### npx (ohne Installation)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

Lädt bluemux beim ersten Lauf herunter und cached es unter `~/.npm/_npx/`. Am besten zum Ausprobieren oder für ad-hoc-Läufe auf Remote-Maschinen geeignet. Jeder Lauf nutzt die neueste veröffentlichte Version.

### Globale Installation

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm und yarn funktionieren analog (`pnpm add -g bluemux` / `yarn global add bluemux`). Folgeläufe starten schneller, weil nichts mehr aufgelöst werden muss. Update mit `cd ~/bluemux && git pull && ./setup.sh`.

Das Binary ist außerdem als `pmux` verfügbar — kürzer.

### Native macOS-App

Lade die aktuelle `.dmg` von [Releases](https://github.com/am-consultingai/bluemux/releases/latest) — Builds für Apple Silicon und Intel sind verfügbar. Auto-Update ist eingebaut.

Die App enthält Node, tmux und den bluemux-Server und ergänzt:

- Ein Menüleisten-Symbol mit Server-Status
- Native Benachrichtigungen (getrennt von Web Push)
- Automatischer Start beim Login (Toggle in **Einstellungen → Allgemein**)

### Aus dem Quellcode

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

Für Entwicklung (Hot Reload):

```bash
pnpm dev
```

## Port und Umgebungsvariablen

bluemux lauscht auf **28022** (web + ssh, als kleines Wortspiel). Override mit `PORT`:

```bash
PORT=9000 bluemux
```

Logging steuerst du über `LOG_LEVEL` (Default `info`) und `LOG_LEVELS` für Pro-Modul-Overrides:

```bash
LOG_LEVEL=debug bluemux
# nur das Claude-Hook-Modul debuggen
LOG_LEVELS=hooks=debug bluemux
# mehrere Module gleichzeitig
LOG_LEVELS=hooks=debug,status=warn bluemux
```

Verfügbare Levels: `trace` · `debug` · `info` · `warn` · `error` · `fatal`. Module, die nicht in `LOG_LEVELS` stehen, fallen auf `LOG_LEVEL` zurück.

Siehe [Ports & Umgebungsvariablen](/bluemux/de/docs/ports-env-vars/) für die vollständige Liste.

## Beim Booten starten

{% call callout('tip', 'Einfachste Option') %}
Wenn du die macOS-App nutzt, aktiviere **Einstellungen → Allgemein → Beim Login starten**. Keine Skripte nötig.
{% endcall %}

Unter Linux mit systemd und in WSL genügt ein Befehl. Er braucht eine globale Installation, `npx` reicht nicht. In einem ausgecheckten Repository führst du zuerst `pnpm build` aus und nimmst `node bin/bluemux.js` statt `bluemux`:

```bash
bluemux service install
```

bluemux startet dann mit dem Computer und läuft weiter, wenn du dich abmeldest. `PORT` und `HOST` werden gespeichert, wenn sie beim Ausführen des Befehls gesetzt sind. Deine Terminals laufen weiter, auch wenn du den Dienst neu startest oder stoppst.

In WSL legt der Befehl außerdem ein kleines Skript, `bluemux-<Distribution>.vbs`, im Autostart-Ordner von Windows ab. Es öffnet WSL im Hintergrund, wenn du dich bei Windows anmeldest, denn WSL startet nicht von selbst und bleibt auch nicht von selbst offen.

| Befehl | Was er macht |
|---|---|
| `bluemux service status` | Zeigt, ob der Dienst installiert ist und läuft |
| `bluemux service uninstall` | Macht die Installation rückgängig; Terminals und Daten bleiben erhalten |
| `systemctl --user restart bluemux` | Startet bluemux neu |

Führe `bluemux service install` erneut aus, wenn du bluemux aktualisiert oder auf eine andere Node.js-Version gewechselt hast. Der Befehl startet bluemux neu und behält die gespeicherten Werte von `PORT` und `HOST` bei. Nach `wsl --shutdown` öffnest du das Skript im Autostart-Ordner oder meldest dich neu bei Windows an.

Unter macOS ohne die App packst du `bluemux` in launchd.

## Updates

| Methode | Befehl |
|---|---|
| npx | automatisch (neueste bei jedem Lauf) |
| Global npm | `cd ~/bluemux && git pull && ./setup.sh` |
| macOS-App | automatisch (App aktualisiert beim Start) |
| Aus dem Quellcode | `git pull && pnpm install && pnpm start` |

## Deinstallation

```bash
bluemux service uninstall         # wenn es mit dem Computer startet
npm uninstall -g bluemux          # oder pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # löscht Einstellungen und Session-Daten
```

Die native App ziehst du wie gewohnt in den Papierkorb. Siehe [Daten-Verzeichnis](/bluemux/de/docs/data-directory/) für eine genaue Übersicht, was unter `~/.bluemux/` liegt.
