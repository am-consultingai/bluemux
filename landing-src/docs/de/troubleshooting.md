---
title: Troubleshooting & FAQ
description: Häufige Probleme, schnelle Antworten und die Fragen, die am meisten kommen.
eyebrow: Referenz
permalink: /de/docs/troubleshooting/index.html
---
{% from "docs/callouts.njk" import callout %}

Wenn etwas hier nicht zu dem passt, was du siehst, [eröffne bitte ein Issue](https://github.com/am-consultingai/bluemux/issues) mit deiner Plattform, deinem Browser und der relevanten Log-Datei aus `~/.bluemux/logs/`.

## Installation & Startup

### `tmux: command not found`

bluemux braucht tmux 3.0+ auf dem Host. Installier es:

```bash
# macOS (Homebrew)
brew install tmux

# Ubuntu / Debian
sudo apt install tmux

# Fedora
sudo dnf install tmux
```

Verifizieren mit `tmux -V`. tmux 2.9+ besteht den Preflight-Check technisch, aber 3.0+ ist das, wogegen wir testen.

### `node: command not found` oder „Node.js 20 oder neuer"

Installier Node 20 LTS oder neuer. Prüfen mit `node -v`. Die native macOS-App bringt ihr eigenes Node mit, das gilt also nur für die `npx` / `npm install -g`-Pfade.

### „bluemux is already running (pid=…, http://localhost:…)"

Ein anderer bluemux-Prozess lebt, ist aber eventuell zu beschäftigt, um zu antworten. Entweder den nutzen (gedruckte URL öffnen) oder zuerst stoppen:

```bash
# finden
ps aux | grep bluemux

# oder via Lock-File killen
kill $(jq -r .pid ~/.bluemux/pmux.lock)
```

### Veraltete Lock — startet nicht, aber kein Prozess läuft

`~/.bluemux/pmux.lock` ist übrig geblieben. Entfernen:

```bash
rm ~/.bluemux/pmux.lock*
```

Falls du bluemux jemals mit `sudo` gestartet hast, gehört die Datei evtl. root — `sudo rm` einmalig.

### `Port 28022 is already in use.`

Ein anderer Prozess hält `28022`. Der Server startet dann nicht, damit Browser, Hooks und CLI nie bei verschiedenen Servern landen. Um einen anderen Port zu wählen:

```bash
PORT=9000 bluemux
```

Finde, was `28022` hält, mit `lsof -iTCP:28022 -sTCP:LISTEN -n -P`.

### Funktioniert es unter Windows?

**Nicht offiziell.** bluemux hängt an `node-pty` und tmux, beide laufen nicht nativ unter Windows. WSL2 funktioniert meistens (du bist effektiv unter Linux), ist aber außerhalb unserer Test-Matrix.

## Sessions & Restore

### Browser geschlossen hat alles getötet

Sollte nicht — tmux hält jede Shell auf dem Server offen. Wenn ein Refresh die Tabs nicht zurückbringt:

1. Prüf, dass der Server noch läuft (`http://localhost:28022/api/health`).
2. Prüf, dass die tmux-Sessions existieren: `tmux -L bluemux ls`.
3. Schau in `~/.bluemux/logs/bluemux.YYYY-MM-DD.N.log` nach Fehlern von `restore`.

Sagt tmux „no server running", hat der Host rebooted oder etwas hat tmux gekillt. Sessions sind weg, aber das Layout (Workspaces, Tabs, Arbeitsverzeichnisse) bleibt in `~/.bluemux/workspaces/{wsId}/layout.json` erhalten und wird beim nächsten bluemux-Start neu gestartet.

### Eine Claude-Session lässt sich nicht resumen

Nach einem Reboot bietet bluemux die Konversationen an, die offen waren, aber keine, die du vorher verlassen hattest. Wenn die zugehörige `~/.claude/projects/.../sessionId.jsonl` nicht mehr existiert (gelöscht oder archiviert), wird die Konversation nicht aufgelistet; starte dann eine neue. Ein ausgegrauter Eintrag nennt den Grund, warum er sich nicht wiederherstellen lässt: Sein Ordner existiert nicht mehr, oder die Konversation läuft bereits anderswo.

### Meine Tabs zeigen alle „unknown"

`unknown` bedeutet, ein Tab war `busy` vor einem Server-Restart, und Recovery läuft noch. `resolveUnknown` läuft im Hintergrund und bestätigt `idle` (Claude beendet) oder `ready-for-review` (finale Assistant-Nachricht vorhanden). Steht ein Tab länger als zehn Minuten in `unknown`, kippt das **Busy-Stuck-Sicherheitsnetz** ihn still auf `idle`. Siehe [STATUS.md](https://github.com/am-consultingai/bluemux/blob/main/docs/STATUS.md) für die vollständige State-Machine.

## Browser & UI

### Web-Push-Notifications feuern nie

Geh diese Checkliste durch:

1. **Nur iOS Safari ≥ 16.4.** Frühere iOS hat überhaupt kein Web Push.
2. **Auf iOS muss es eine PWA sein.** Tipp **Teilen → Zum Home-Bildschirm** zuerst; Push feuert nicht aus einem normalen Safari-Tab.
3. **HTTPS erforderlich.** Selbstsignierte Zertifikate funktionieren nicht — Web Push verweigert die Registrierung still. Nutz Tailscale Serve (kostenloses Let's Encrypt) oder eine echte Domain hinter Nginx / Caddy.
4. **Notification-Berechtigung erteilt.** **Einstellungen → Notification → An** in bluemux *und* die Browser-Berechtigung müssen beide erlaubt sein.
5. **Abonnements existieren.** `~/.bluemux/push-subscriptions.json` sollte einen Eintrag fürs Gerät haben. Falls leer, erteil die Berechtigung neu.

Siehe [Browser-Unterstützung](/bluemux/de/docs/browser-support/) für die vollständige Kompatibilitätsmatrix.

### iOS Safari 16.4+, aber trotzdem keine Notifications

Manche iOS-Versionen verlieren das Abonnement nach langer PWA-geschlossen-Phase. Öffne die PWA, lehn die Notification-Berechtigung ab und erteile sie neu, und prüf `push-subscriptions.json` erneut.

### Safari-Privatfenster persistiert nichts

IndexedDB ist in Safari 17+ Privatfenstern deaktiviert, der Workspace-Cache überlebt also keinen Restart. Nutz ein normales Fenster.

### Mobile-Terminal verschwindet nach Backgrounding

iOS Safari baut den WebSocket nach ca. 30 s Backgrounding ab. tmux hält die eigentliche Session am Leben — wenn du zum Tab zurückkehrst, verbindet sich bluemux neu und rendert neu. Das ist iOS, nicht wir.

### Firefox + Tailscale Serve = Zertifikats-Warnung

Wenn dein Tailnet eine Custom-Domain nutzt, die nicht `*.ts.net` ist, ist Firefox bei HTTPS-Trust pingeliger als Chrome. Akzeptier das Zertifikat einmal — danach bleibt es.

### „Browser zu alt" oder Features fehlen

Führ **Einstellungen → Browser-Check** für einen Pro-API-Bericht aus. Alles unter den Mindestversionen in [Browser-Unterstützung](/bluemux/de/docs/browser-support/) verliert Features graceful, ist aber nicht unterstützt.

## Netzwerk & Remote-Zugriff

### Kann ich bluemux ins Internet exponieren?

Ja, aber immer über HTTPS. Empfohlen:

1. **Tailscale Serve** — `tailscale serve --bg 28022` gibt WireGuard-Verschlüsselung + automatische Zertifikate. Kein Port-Forwarding nötig.
2. **Reverse-Proxy** — Nginx / Caddy / Traefik. Stell sicher, die `Upgrade`- und `Connection`-Header zu forwarden, sonst brechen WebSockets.

Plain HTTP über das offene Internet ist eine schlechte Idee — der Auth-Cookie ist HMAC-signiert, aber die WebSocket-Payloads (Terminal-Bytes!) sind nicht verschlüsselt.

### Andere Geräte im LAN erreichen bluemux nicht

Standardmäßig erlaubt bluemux nur Localhost. Öffne den Zugriff via Env oder in den App-Einstellungen:

```bash
HOST=lan,localhost bluemux       # LAN-freundlich
HOST=tailscale,localhost bluemux # tailnet-freundlich
HOST=all bluemux                 # alles
```

Oder **Einstellungen → Netzwerk-Zugriff** in der App, das in `~/.bluemux/config.json` schreibt. (Wenn `HOST` per Env gesetzt ist, ist das Feld gesperrt.) Siehe [Ports & Umgebungsvariablen](/bluemux/de/docs/ports-env-vars/) für Keyword- und CIDR-Syntax.

### Reverse-Proxy-WebSocket-Probleme

Wenn `/api/terminal` verbindet und sofort wieder abbricht, strippt der Proxy `Upgrade` / `Connection`-Header. Minimales Nginx:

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

Wenn Seiten laden, aber Speichern, Einloggen oder Terminals mit **403** fehlschlagen, gibt der Proxy die Adresse aus deinem Browser nicht weiter. bluemux lehnt Anfragen von anderen Websites ab und schreibt beide Adressen ins Log (`refused a request from another site`). `Host $http_host` wie oben behebt das.

Caddy: WebSocket-Forwarding ist Default; einfach `reverse_proxy 127.0.0.1:28022`.

## Daten & Speicherung

### Wo sind meine Daten?

Alles ist lokal unter `~/.bluemux/`. Nichts verlässt deine Maschine. Das Login-Passwort ist ein scrypt-Hash in `config.json`. Siehe [Daten-Verzeichnis](/bluemux/de/docs/data-directory/) für das vollständige Layout.

### Ich habe mein Passwort vergessen

Lösch `~/.bluemux/config.json` und starte neu. Onboarding läuft erneut. Workspaces, Layouts und History bleiben (das sind separate Dateien).

### bluemux startet nicht: `config.json is damaged`

bluemux rät hier nicht, denn ein fehlendes Passwort würde die Einrichtung für jeden öffnen. Reparier `~/.bluemux/config.json` oder verschieb die Datei an einen anderen Ort, um die Einrichtung noch einmal zu durchlaufen.

### Tab-Indikator hängt für immer auf „Busy"

Wurde Claude gekillt, bemerkt bluemux das innerhalb von etwa einer Minute und setzt den Status zurück. In einem Codex-Tab kann das gelegentlich bis zu zehn Minuten dauern; wenn du nicht warten willst, schließ den Tab und öffne einen neuen. Für Root-Cause-Analyse mit `LOG_LEVELS=hooks=debug,status=debug` laufen lassen.

### Konfligiert es mit meiner bestehenden tmux-Config?

Nein. bluemux betreibt ein isoliertes tmux auf einem dedizierten Socket (`-L bluemux`) mit eigener Config (`src/config/tmux.conf`). Deine `~/.tmux.conf` und alle bestehenden tmux-Sessions bleiben unangetastet.

## Kosten & Nutzung

### Spart bluemux mir Geld?

Direkt nicht. Was es tut: **Nutzung transparent machen** — heutige / monatliche / pro-Projekt-Kosten, pro-Modell-Token-Aufschlüsselungen und 5h- / 7d-Rate-Limit-Countdowns sind alle auf einem Bildschirm, sodass du dein Tempo dosieren kannst, bevor du an die Wand knallst.

### Ist bluemux selbst kostenpflichtig?

Nein. bluemux ist MIT-lizensierte Open Source. Claude-Code-Nutzung wird separat von Anthropic abgerechnet.

### Werden meine Daten irgendwohin gesendet?

Nein. bluemux ist vollständig self-hosted. Die einzigen Netzwerk-Calls sind zu deiner lokalen Claude-CLI (die selbst mit Anthropic redet) und der Versions-Check via `update-notifier` beim Start. Versions-Check mit `NO_UPDATE_NOTIFIER=1` deaktivieren.

## Wie es weitergeht

- **[Browser-Unterstützung](/bluemux/de/docs/browser-support/)** — detaillierte Kompatibilitätsmatrix und bekannte Browser-Eigenheiten.
- **[Daten-Verzeichnis](/bluemux/de/docs/data-directory/)** — was jede Datei tut und was sicher gelöscht werden kann.
- **[Architektur](/bluemux/de/docs/architecture/)** — wie die Teile zusammenpassen, wenn etwas tieferes Graben braucht.
