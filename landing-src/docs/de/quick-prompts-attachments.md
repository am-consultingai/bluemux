---
title: Quick-Prompts & Anhänge
description: Eine gespeicherte Prompt-Bibliothek, Drag-Drop-Bilder, Datei-Anhänge und eine wiederverwendbare Nachrichten-History — alles in der Eingabeleiste der Codex-Tabs.
eyebrow: Codex
permalink: /de/docs/quick-prompts-attachments/index.html
---
{% from "docs/callouts.njk" import callout %}

Auf dieser Seite geht es um **Codex-Tabs**. Claude läuft in einem Terminal-Tab und hat seine eigene Eingabe; am Desktop kannst du Bilder auf dieses Terminal ziehen.

Die Eingabeleiste unter der Chat-Ansicht ist mehr als ein Textfeld. Sie ist der Ort, an dem gespeicherte Prompts, Anhänge und Nachrichten-History leben, damit das, was du zehnmal am Tag tippst, nicht zehnmal getippt werden muss.

## Quick-Prompts

Quick-Prompts sind kurze, benannte Einträge, gespeichert in `~/.bluemux/quick-prompts.json`. Sie erscheinen als Chips unter der Eingabeleiste — ein Klick setzt den Prompt in die Eingabe, fertig zum Senden.

Zwei Built-ins sind out-of-the-box dabei und können jederzeit deaktiviert werden:

- **Commit**
- **Simplify**

Eigene unter **Einstellungen → Schnellbefehle** hinzufügen:

1. Klick **Prompt hinzufügen**.
2. Gib einen Namen (das Chip-Label) und einen Body (der Text, der eingefügt wird) an.
3. Per Drag umsortieren. Toggle aus, um zu verstecken, ohne zu löschen.

Was du im Body tippst, wird unverändert eingefügt — inklusive mehrzeiliger Prompts oder Templates wie „Erkläre die im Editor offene Datei und schlag eine Verbesserung vor."

## Bilder per Drag & Drop

Drop eine Bilddatei (PNG, JPG, WebP usw.) irgendwo auf die Eingabeleiste, um sie anzuhängen. bluemux lädt die Datei in einen temporären Pfad auf dem Server hoch und fügt automatisch eine Referenz in deinen Prompt ein.

Du kannst außerdem:

- ein Bild **direkt aus der Zwischenablage einfügen**
- die **Büroklammer klicken**, um aus einem Datei-Dialog zu wählen
- bis zu **20 Dateien pro Nachricht** anhängen

Eine Thumbnail-Leiste erscheint über der Eingabe, solange Anhänge anstehen. Jedes Thumbnail hat ein X zum Entfernen vor dem Senden.

## Andere Datei-Anhänge

Dieselbe Büroklammer funktioniert auch für Nicht-Bilddateien — Markdown, JSON, CSV, Source-Files, alles. bluemux legt sie in ein Temp-Verzeichnis und fügt den Pfad ein, damit Codex sie als Teil der Anfrage lesen kann.

Das ist der einfachste Weg, etwas zu teilen, das Codex nicht selbst erreichen kann — wie ein von einer anderen Maschine kopierter Stack-Trace oder eine Config-Datei aus einem anderen Projekt.

## Mobil-freundlich

Anhänge und die Büroklammer sind auf dem Handy in voller Größe. Drop einen Screenshot aus dem iOS-Share-Sheet oder nutz den Kamera-Button (Android), um ein Foto direkt aus der Galerie anzuhängen.

Die Eingabeleiste reflowt für schmale Bildschirme — die Chips werden zu einem horizontalen Scroller, das Textfeld wächst auf bis zu fünf Zeilen, bevor es scrollt.

## Nachrichten-History

Jeder Prompt, den du in einem Workspace gesendet hast, wird in einer pro-Workspace-History behalten. Um einen wiederzuverwenden, öffne den **Nachrichtenverlauf**, eine durchsuchbare Liste.

Alte Einträge können aus dem Picker gelöscht werden. History wird neben anderen Workspace-Daten unter `~/.bluemux/` gespeichert, niemals außerhalb der Maschine gesendet.

## Tastatur

| Taste | Aktion |
|---|---|
| <kbd>⌘I</kbd> | Eingabe von überall in der Session-Ansicht fokussieren |
| <kbd>Enter</kbd> | Senden |
| <kbd>⇧Enter</kbd> | Neue Zeile einfügen |
| <kbd>Esc</kbd> | Eingabeleiste verlassen und das Terminal fokussieren |

## Wie es weitergeht

- **[Live-Session-Ansicht](/bluemux/de/docs/live-session-view/)** — wo deine Prompts und die Antworten erscheinen.
- **[Tastenkürzel](/bluemux/de/docs/keyboard-shortcuts/)** — die vollständige Bindungstabelle.
- **[Berechtigungs-Prompts](/bluemux/de/docs/permission-prompts/)** — was passiert, wenn du eine Anfrage sendest, die Approval braucht.
