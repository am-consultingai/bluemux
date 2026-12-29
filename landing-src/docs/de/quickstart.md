---
title: Schnellstart
description: Bring bluemux mit Node.js und tmux in unter einer Minute zum Laufen.
eyebrow: Erste Schritte
permalink: /de/docs/quickstart/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux ist ein web-nativer Multiplexer, der jede Claude-Code-Session auf einem Dashboard verwaltet, mit `tmux` als Persistenz-Layer — gemacht für die Nutzung am Schreibtisch und am Handy.

## Bevor du loslegst

Du brauchst zwei Dinge auf der Maschine, die bluemux hosten soll.

- **Node.js 20 oder neuer** — prüfe mit `node -v`.
- **tmux** — prüfe mit `tmux -V`. Ab Version 3.0 ist alles in Ordnung.

{% call callout('note', 'Nur macOS / Linux') %}
Windows wird nicht offiziell unterstützt. bluemux setzt auf `node-pty` und tmux, die unter Windows nicht nativ laufen. WSL2 funktioniert meistens, ist aber außerhalb unserer Test-Matrix.
{% endcall %}

## Ausführen

Ein Befehl. Keine globale Installation nötig.

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

bluemux startet auf Port `28022`. Öffne den Browser:

```
http://localhost:28022
```

Beim ersten Start wirst du durch die Einrichtung geführt, mit oder [ohne Passwort](/bluemux/de/docs/security-auth/#kein-passwort-auf-diesem-rechner), und legst deinen ersten Workspace an.

{% call callout('tip') %}
Lieber persistent installieren? `pnpm add -g bluemux && bluemux` funktioniert genauso. Updates sind ein `pnpm up -g bluemux` entfernt.
{% endcall %}

## Eine Claude-Session öffnen

Im Dashboard:

1. Klicke **Neuer Tab** in einem beliebigen Workspace.
2. Wähle **Claude** (oder führe einfach `claude` in einem normalen Terminal aus).
3. bluemux zeigt den Status am Tab und am Workspace und benachrichtigt dich, wenn Claude fertig ist oder dich braucht.

Deine Session bleibt bestehen, auch wenn du den Browser schließt — tmux hält den Prozess auf dem Server am Leben. Nach einem Reboot fragt bluemux, welche der offenen Claude-Konversationen wiederhergestellt werden sollen.

## Vom Handy aus erreichen

Standardmäßig lauscht bluemux nur auf `localhost`. Für sicheren externen Zugriff nutzt du Tailscale Serve (WireGuard + automatisches HTTPS, kein Port-Forwarding):

```bash
tailscale serve --bg 28022
```

Öffne `https://<machine>.<tailnet>.ts.net` auf deinem Handy, tippe **Teilen → Zum Home-Bildschirm**, und bluemux wird zur PWA, die auch im Hintergrund Web-Push-Benachrichtigungen empfängt.

Siehe [Tailscale-Zugriff](/bluemux/de/docs/tailscale/) für die vollständige Einrichtung oder [PWA-Setup](/bluemux/de/docs/pwa-setup/) für iOS- und Android-Details.

## Wie es weitergeht

- **[Installation](/bluemux/de/docs/installation/)** — Plattform-Details, native macOS-App, Autostart.
- **[Browser-Unterstützung](/bluemux/de/docs/browser-support/)** — Kompatibilitätsmatrix für Desktop und Mobile.
- **[Erste Session](/bluemux/de/docs/first-session/)** — geführte Tour durchs Dashboard.
- **[Tastenkürzel](/bluemux/de/docs/keyboard-shortcuts/)** — alle Bindings auf einen Blick.
