---
title: Layouts speichern & wiederherstellen
description: Warum deine Tabs genau dort wieder auftauchen, wo du sie verlassen hast — auch nach einem Server-Reboot.
eyebrow: Workspaces & Terminal
permalink: /de/docs/save-restore/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux ist um die Idee gebaut, dass das Schließen eines Browser-Tabs keine Session beendet. Zwei Bausteine arbeiten zusammen: tmux hält die Shells am Leben, und `~/.bluemux/workspaces.json` merkt sich das Layout.

## Was persistiert wird

Alles, was du in einem Workspace siehst:

- Tabs und ihre Reihenfolge
- Panel-Splits und ihre Verhältnisse
- Was jeder Tab zeigt — Terminal, Codex, Diff, Web Browser
- Arbeitsverzeichnis jeder Shell
- Workspace-Gruppen, Namen und Reihenfolge

`workspaces.json` wird bei jeder Layout-Änderung transaktional aktualisiert, die Datei spiegelt also immer den aktuellen Zustand. Siehe [Daten-Verzeichnis](/bluemux/de/docs/data-directory/) für die On-Disk-Datei-Übersicht.

## Browser schließen

Tab schließen, neu laden, Laptop zuklappen. Nichts davon beendet Sessions.

Jede Shell lebt in einer tmux-Session auf dem dedizierten `purple`-Socket — vollständig isoliert von deiner persönlichen `~/.tmux.conf`. Öffne `http://localhost:28022` eine Stunde später, und der WebSocket hängt sich an dieselbe tmux-Session, spielt das Scrollback erneut ab und übergibt die Live-PTY zurück an xterm.js.

Du stellst nichts wieder her; du verbindest dich neu.

{% call callout('tip', 'Auch am Handy') %}
Dasselbe gilt für dein Handy. Schließ die PWA, sperr das Gerät, komm morgen zurück — das Dashboard hängt sich neu an, und alles ist da.
{% endcall %}

## Recovery nach einem Server-Reboot

Ein Reboot tötet die tmux-Prozesse — sie sind nur OS-Prozesse. bluemux behandelt das beim nächsten Start:

1. **Layout lesen** — `workspaces.json` beschreibt jeden Workspace, jedes Panel und jeden Tab.
2. **Nach Claude fragen** — wenn du bluemux öffnest, listet *Letzte Sitzung wiederherstellen?* die Claude-Konversationen auf, die offen waren, egal ob du sie über das Menü gestartet oder `claude` eingetippt hast. Stell alle oder nur einige wieder her; jede geht mit `claude --resume {sessionId}` in ihrem eigenen Ordner und Tab weiter.
3. **Terminals neu erstellen** — ein normales Terminal startet wieder in seinem gespeicherten Arbeitsverzeichnis, sobald du seinen Tab öffnest.

Mit **Nicht jetzt** geht nichts verloren: Jeder dieser Tabs bietet selbst **Gespräch wiederherstellen** an, und beim nächsten Start wird wieder gefragt. **Nicht wiederherstellen** verwirft sie; in der Session-Liste bleiben sie erhalten. Eine Konversation, die du vor dem Reboot verlassen hattest, wird nicht aufgelistet.

Unter **Einstellungen → Agent → Gespräche nach einem Neustart** kannst du auch festlegen, dass alle ohne Nachfrage wieder geöffnet werden oder gar keine.

Claude wird mit den Optionen von bluemux wiederhergestellt. Optionen, die du selbst eingetippt hast, etwa ein anderes Modell, merkt sich bluemux nicht.

## Was nicht zurückkommt

Eine Handvoll Dinge lässt sich nicht persistieren:

- **In-Memory-Shell-State** — Umgebungsvariablen, die du gesetzt hast, Background-Jobs, REPLs mitten im Gedanken.
- **Vordergrundprozesse außer `claude`** — `vim`-Buffer, `htop`, `docker logs -f`. Die Shell ist im selben Verzeichnis zurück; der Prozess nicht.

Das ist der Standard-tmux-Vertrag: Die Shell überlebt, Prozesse darin nicht zwingend.

## Manuelle Steuerung

Normalerweise musst du das nicht anfassen, aber für die Neugierigen:

- Der tmux-Socket heißt `purple`. Inspizieren mit `tmux -L bluemux ls`.
- Sessions heißen `pt-{workspaceId}-{paneId}-{tabId}`.
- `workspaces.json` zu bearbeiten, während bluemux läuft, ist unsicher — der Server hält sie offen und schreibt durch.

Für die tiefere Story (binäres Protokoll, Backpressure, JSONL-Watching) siehe [Wie es funktioniert](/bluemux/#how) auf der Landingpage.

## Wie es weitergeht

- **[Workspaces & Gruppen](/bluemux/de/docs/workspaces-groups/)** — was pro Workspace gespeichert wird.
- **[Tabs & Panels](/bluemux/de/docs/tabs-panes/)** — was pro Tab gespeichert wird.
- **[Browser-Unterstützung](/bluemux/de/docs/browser-support/)** — bekannte Eigenheiten rund um mobile Hintergrund-Tabs und Reconnects.
