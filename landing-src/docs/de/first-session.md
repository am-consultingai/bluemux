---
title: Erste Session
description: Eine geführte Tour durchs Dashboard — vom leeren Workspace zur ersten laufenden, überwachten Claude-Session.
eyebrow: Erste Schritte
permalink: /de/docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux läuft bereits (falls nicht, siehe [Schnellstart](/bluemux/de/docs/quickstart/)). Diese Seite erklärt, was die UI tatsächlich macht, damit sich die ersten Minuten weniger abstrakt anfühlen.

## Das Dashboard

Wenn du `http://localhost:28022` öffnest, landest du in einem **Workspace**. Stell dir einen Workspace als Ordner zusammenhängender Tabs vor — einer für das Projekt, das du gerade Claude-codest, einer für die Docs, die du schreibst, einer für ad-hoc-Shell-Arbeit.

Das Layout:

- **Linke Seitenleiste** — Workspaces und Sessions, Claude-Status-Badges, Rate-Limit-Widget, Notizen, Statistiken
- **Hauptbereich** — Panels innerhalb des aktuellen Workspaces; jedes Panel kann mehrere Tabs enthalten
- **Obere Leiste** — Workspace-Name, Split-Steuerung, Einstellungen

Schalte die Seitenleiste jederzeit mit <kbd>⌘B</kbd> ein/aus. Wechsel zwischen Workspace- und Session-Modus mit <kbd>⌘⇧B</kbd>.

## Einen Workspace anlegen

Beim ersten Start hast du einen Standard-Workspace. Um einen weiteren hinzuzufügen:

1. Klicke in der Seitenleiste auf **+ Workspace** oder drücke <kbd>⌘N</kbd>.
2. Wähle einen Ordner. Passende Ordner werden schon beim Tippen aufgelistet; <kbd>Tab</kbd> vervollständigt den Namen wie im Terminal, und bereits verwendete Ordner stehen oben.
3. **Claude öffnen** (<kbd>Enter</kbd>) startet Claude dort; **Terminal öffnen** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>) öffnet eine einfache Shell.

Du kannst Workspaces später per Drag-and-Drop in der Seitenleiste umsortieren und umbenennen.

## Den ersten Tab öffnen

Der Workspace öffnet sich mit diesem einen Tab. Weitere fügst du mit <kbd>⌘T</kbd> oder dem **+**-Button in der Tab-Leiste hinzu.

Wähle, was darin laufen soll:

- **Terminal** — eine leere Shell. Gut für `vim`, `docker`, Skripte.
- **Claude** — ein Terminal mit bereits laufendem `claude`.

{% call callout('tip', 'claude selbst eintippen geht auch') %}
Wenn du `claude` selbst in einem Terminal-Tab startest, bemerkt bluemux das und zeigt den Status genauso an.
{% endcall %}

## Den Session-Status lesen

Schau in der **Seitenleiste** auf deinen Workspace. Dort steht, wie viele Sessions dich brauchen, arbeiten oder fertig sind. Jeder Tab zeigt einen dieser Zustände:

| Zustand | Bedeutung |
|---|---|
| **Idle** (kein Punkt; grauer Ring in der Seitenleiste) | Claude wartet auf deine Eingabe. |
| **Busy** (Spinner) | Claude arbeitet — liest Dateien, führt Tools aus. |
| **Eingabe nötig** (gelb) | Claude hat einen Berechtigungs-Prompt oder eine Frage. |
| **Review** (lila) | Arbeit erledigt, Claude ist gestoppt; es gibt etwas zu prüfen. |

Übergänge sind nahezu sofort. Siehe [Session-Status](/bluemux/de/docs/session-status/) für die Erkennungslogik.

## Auf einen Berechtigungs-Prompt antworten

Wenn Claude ein Tool ausführen oder eine Datei bearbeiten will, werden der Tab und sein Workspace gelb. Hast du Benachrichtigungen eingeschaltet und ist bluemux auf keinem Bildschirm offen, meldet sich dein Handy. Antworte in Claudes Terminal mit den Zifferntasten. Mehr dazu unter [Berechtigungs-Prompts](/bluemux/de/docs/permission-prompts/).

## Splitten und wechseln

Wenn ein Tab läuft, probier:

- <kbd>⌘D</kbd> — aktuelles Panel nach rechts splitten
- <kbd>⌘⇧D</kbd> — nach unten splitten
- <kbd>⌘⌥←/→/↑/↓</kbd> — Fokus zwischen Splits bewegen
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — voriger / nächster Tab

Vollständige Liste auf der Seite [Tastenkürzel](/bluemux/de/docs/keyboard-shortcuts/).

## Speichern und wiederherstellen

Schließ den Browser. Deine Tabs verschwinden nicht — tmux hält sie auf dem Server offen. Aktualisiere in einer Stunde (oder einer Woche), und bluemux stellt das exakte Layout wieder her, inklusive Split-Verhältnissen und Arbeitsverzeichnissen.

Sogar ein Server-Reboot ist erholbar: Beim Neustart liest bluemux das gespeicherte Layout aus `~/.bluemux/workspaces.json`, startet Shells in den richtigen Verzeichnissen und fragt, welche der offenen Claude-Konversationen wiederhergestellt werden sollen.

## Vom Handy aus erreichen

Führe aus:

```bash
tailscale serve --bg 28022
```

Öffne auf dem Handy `https://<machine>.<tailnet>.ts.net`, tippe **Teilen → Zum Home-Bildschirm** und erteile Benachrichtigungs-Berechtigungen. Du erhältst jetzt Push-Alerts für **Eingabe nötig**- und **Review**-Zustände, auch wenn der Tab geschlossen ist.

Vollständige Anleitung: [PWA-Setup](/bluemux/de/docs/pwa-setup/) · [Web Push](/bluemux/de/docs/web-push/) · [Tailscale](/bluemux/de/docs/tailscale/).

## Wie es weitergeht

- **[Tastenkürzel](/bluemux/de/docs/keyboard-shortcuts/)** — alle Bindings auf einen Blick.
- **[Browser-Unterstützung](/bluemux/de/docs/browser-support/)** — Kompatibilitätsmatrix, vor allem iOS Safari 16.4+.
- Erkunde die Seitenleiste: **Notizen** (<kbd>⌘⇧E</kbd>) für den AI-Tagesbericht, **Statistiken** (<kbd>⌘⇧U</kbd>) für Nutzungsanalysen.
