---
title: Berechtigungs-Prompts
description: bluemux sagt dir auf jedem Gerät Bescheid, wenn Claude Code oder Codex auf deine Erlaubnis wartet, damit keine Aufgabe unbemerkt hängen bleibt.
eyebrow: Claude Code & Codex
permalink: /de/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code und Codex halten an und warten, wenn sie deine Erlaubnis brauchen, zum Beispiel um einen Befehl auszuführen oder eine Datei zu schreiben. bluemux sorgt dafür, dass du es mitbekommst.

## Wie du davon erfährst

- Der Tab und sein Workspace wechseln auf **Eingabe nötig** (gelb), und der Workspace zeigt „1 braucht dich".
- Mit eingeschalteten Benachrichtigungen bekommen deine Geräte einen Push, auch wenn der Browser geschlossen ist. Ein Tipp darauf öffnet den Tab, der wartet. Solange du bluemux auf irgendeinem Gerät vor dir offen hast, wird kein Push gesendet.

## Claude antworten

Claude fragt in seinem Terminal, also antwortest du dort: mit den Zifferntasten oder mit den Pfeiltasten und <kbd>Enter</kbd>. Am Handy nutzt du die Tastenleiste unter dem Terminal.

Sobald du geantwortet hast, geht der Status von selbst zurück auf **Busy**.

## Codex antworten

In einem Codex-Tab erscheint der Prompt in der Chat-Ansicht. Klick auf eine Option, um zu antworten. Lassen sich die Optionen nicht lesen, schalte den Tab auf **Terminal** um und antworte dort.

{% call callout('tip', 'Vom Handy aus genehmigen') %}
Richte [Tailscale + PWA](/bluemux/de/docs/quickstart/) ein, um den Push zu bekommen und auch fern vom Schreibtisch zu antworten.
{% endcall %}

## Wie es weitergeht

- **[Session-Status](/bluemux/de/docs/session-status/)** — was **Eingabe nötig** bedeutet und wie es erkannt wird.
- **[Web-Push-Benachrichtigungen](/bluemux/de/docs/web-push/)** — Benachrichtigungen für jedes Gerät einschalten.
- **[Browser-Unterstützung](/bluemux/de/docs/browser-support/)** — Web-Push-Anforderungen (besonders iOS Safari 16.4+).
