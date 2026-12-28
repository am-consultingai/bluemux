---
title: Session-Status
description: Woher bluemux weiß, ob Claude oder Codex arbeitet, auf dich wartet oder fertig ist.
eyebrow: Claude Code & Codex
permalink: /de/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

Jeder Tab mit Claude und jeder Codex-Tab zeigt dir auf einen Blick, was dort passiert, und der Workspace fasst es zusammen: „1 braucht dich", „2 in Arbeit", „1 fertig". Diese Seite erklärt, woher diese Zustände kommen.

## Die vier Zustände

| Zustand | Indikator | Bedeutung |
|---|---|---|
| **Idle** | keiner am Tab, grauer Ring in der Seitenleiste | Claude wartet auf deinen nächsten Prompt. |
| **Busy** | Spinner | Claude arbeitet — liest, editiert, führt Tools aus. |
| **Eingabe nötig** | gelber Puls | Ein Berechtigungs-Prompt oder eine Frage wartet auf dich. |
| **Review** | lila Puls | Claude ist fertig, und es gibt etwas zu prüfen. |

Ein fünfter Wert, **unknown**, erscheint kurz für Tabs, die `busy` waren, als der Server neu gestartet wurde. Er löst sich von selbst auf, sobald bluemux die Session erneut verifizieren kann.

## Woher die Zustände kommen

**Claude** schreibt für jede laufende Session eine kleine Datei unter `~/.claude/sessions/`, mit ihrem Status und dem Terminal, in dem sie läuft. bluemux liest diese Dateien, daher ist es egal, ob du Claude aus bluemux gestartet oder `claude` selbst eingetippt hast. Ältere Claude-Versionen, die dort keinen Status melden, verfolgt bluemux stattdessen über Hooks, und die hat nur Claude, das aus bluemux gestartet wurde.

**Codex** meldet sich über Hooks, die bluemux beim Start von Codex hinzufügt.

„Review" heißt, dass Claude oder Codex wirklich geantwortet hat. Wenn du <kbd>Esc</kbd> drückst oder einen Befehl ohne Antwort ausführst, geht der Tab ohne Benachrichtigung zurück auf idle.

Eine langsamere Prüfung alle 30–60 Sekunden holt verpasste Änderungen nach und bemerkt Sessions, deren Prozess gekillt wurde.

## Nach einem Server-Neustart

Eine Session, die fertig wurde, während bluemux nicht lief, erscheint als **Review**. Was in der Zwischenzeit passiert ist, löst keinen Push aus; du wirst nur über *neue* Ereignisse benachrichtigt.

## Wo der Zustand auftaucht

- Workspace in der Seitenleiste, in Worten; gelb hervorgehoben, solange dich etwas braucht, außer es ist der gerade geöffnete
- Punkt an jedem Tab
- Bell-Icon-Counts und das Notification-Sheet
- Browser-Tab-Titel (zählt Aufmerksamkeitsitems)
- Web Push und Desktop-Benachrichtigungen für `needs-input` und `ready-for-review`

## Wie voll der Kontext von Claude ist

Eine Zahl wie `312K` an einem Tab sagt dir, wie viele Tokens der Kontext von Claude enthält. Sie erscheint ab 10 %, wird gelb, wenn der Kontext halb voll ist, und rot ab 80 %. Ein Workspace zeigt den Claude mit dem vollsten Kontext, zum Beispiel `312K / 1M`.

Zeig mit der Maus auf die Zahl an einem Tab, um die Details zu sehen: den Kontext und was die Session bisher verbraucht hat (**Eingabe** ist neuer Input einschließlich Cache-Writes, **Cache** ist Input, der erneut aus dem Cache gelesen wurde). Nach dem Komprimieren verschwindet die Zahl bis zur nächsten Antwort von Claude. Auf dem Smartphone tippst du in der Tab-Liste auf die Zahl.

Hast du den Kontext mit `/autocompact` begrenzt (oder mit `autoCompactWindow` in `~/.claude/settings.json`), beziehen sich Farben und Prozentwert auf dieses Limit. Ein Limit, das anderswo gesetzt ist, etwa in einer Umgebungsvariable, sieht bluemux nicht. Meldet Claude die Größe des Kontextfensters nicht, richtet sich bluemux nach dem Modell.

Ausschalten kannst du die Zahlen unter **Einstellungen → Agent → Kontextgröße anzeigen**.

## Wie es weitergeht

- **[Berechtigungs-Prompts](/bluemux/de/docs/permission-prompts/)** — was zu tun ist, wenn eine Session dich braucht.
- **[Live-Session-Ansicht](/bluemux/de/docs/live-session-view/)** — wie Claude und Codex in einem Tab aussehen.
- **[Erste Session](/bluemux/de/docs/first-session/)** — die Dashboard-Tour im Kontext.
