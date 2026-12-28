---
title: Live-Session-Ansicht
description: Claude läuft in einem Terminal-Tab mit Live-Status; Codex-Tabs bieten zusätzlich eine Chat-Ansicht, die Nachrichten, Tool-Calls und Prompts als Events anordnet.
eyebrow: Claude Code & Codex
permalink: /de/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude und Codex laufen beide in tmux auf dem Server. Was du im Browser davon siehst, unterscheidet sich.

## Claude

Claude läuft in einem normalen Terminal-Tab, mit seiner eigenen Oberfläche. bluemux ergänzt, was ein Terminal nicht zeigen kann: den [Status](/bluemux/de/docs/session-status/) am Tab und am Workspace und eine Benachrichtigung, wenn Claude fertig ist oder dich braucht.

Es ist egal, ob du Claude über das Neuer-Tab-Menü startest oder `claude` in einer Shell eintippst.

## Codex-Tabs

Ein Codex-Tab ersetzt das rohe Terminal durch eine Chat-Ansicht derselben Session:

| Typ | Was es zeigt |
|---|---|
| **Nutzer-Nachricht** | Dein Prompt als Chat-Bubble. |
| **Assistant-Nachricht** | Die Antwort, als Markdown gerendert. |
| **Tool-Call** | Tool-Name, wichtige Argumente und die Antwort. |
| **Berechtigungs-Prompt** | Die Optionen, die Codex anbietet; du antwortest per Klick. |

Neue Einträge erscheinen, sobald Codex sie schreibt. Die Ansicht scrollt mit, solange du unten bist, und bleibt stehen, wenn du nach oben scrollst; ältere Einträge laden bei Bedarf nach.

Das Terminal ist weiterhin da: Am Desktop liegt es unter dem Chat, und im Modus-Menü des Tabs kannst du auf **Terminal** umschalten. Beim Umschalten wird nichts neu gestartet.

{% call callout('tip', 'Zur Eingabe springen') %}
Drück <kbd>⌘I</kbd>, um die Eingabeleiste unten zu fokussieren. Um Codex zu unterbrechen, klick darin auf den Stopp-Button.
{% endcall %}

## Wie es weitergeht

- **[Berechtigungs-Prompts](/bluemux/de/docs/permission-prompts/)** — wie du davon erfährst und wo du antwortest.
- **[Session-Status](/bluemux/de/docs/session-status/)** — woher der Status kommt.
- **[Quick-Prompts & Anhänge](/bluemux/de/docs/quick-prompts-attachments/)** — was die Eingabeleiste kann.
