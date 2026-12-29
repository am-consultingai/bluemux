---
title: Tabs & Panels
description: Wie Tabs in einem Workspace funktionieren, wie du Panels splittest und welche Shortcuts den Fokus zwischen ihnen bewegen.
eyebrow: Workspaces & Terminal
permalink: /de/docs/tabs-panes/index.html
---
{% from "docs/callouts.njk" import callout %}

Ein Workspace ist in **Panels** unterteilt, und jedes Panel hält einen Stapel **Tabs**. Splits geben dir parallele Sichten; Tabs lassen ein Panel mehrere Shells beherbergen, ohne Bildschirmplatz zu opfern.

## Tabs

Jeder Tab ist eine echte Shell, an eine tmux-Session angebunden. Der Tab-Titel kommt vom Vordergrundprozess — tippe `vim` und der Tab benennt sich um; beende ihn und er kehrt zum Verzeichnisnamen zurück.

| Aktion | macOS | Linux / Windows |
|---|---|---|
| Neuer Tab | <kbd>⌘T</kbd> | <kbd>Ctrl+T</kbd> |
| Tab schließen | <kbd>⌘W</kbd> | <kbd>Ctrl+W</kbd> |
| Voriger Tab | <kbd>⌘⇧[</kbd> | <kbd>Ctrl+Shift+[</kbd> |
| Nächster Tab | <kbd>⌘⇧]</kbd> | <kbd>Ctrl+Shift+]</kbd> |
| Zu Tab 1–9 | <kbd>⌃1</kbd> – <kbd>⌃9</kbd> | <kbd>Alt+1</kbd> – <kbd>Alt+9</kbd> |

Zieh einen Tab in der Tab-Leiste, um ihn umzusortieren. Der **+**-Button am Ende der Tab-Leiste öffnet dasselbe Neuer-Tab-Menü wie <kbd>⌘T</kbd>.

{% call callout('tip', 'Mehr als Terminals') %}
Im Neuer-Tab-Menü kannst du **Claude**, **Codex**, **Sitzungsliste**, **Terminal** oder **Web Browser** wählen. Alles sind Tabs — du kannst sie im selben Panel mischen und mit den Shortcuts oben zwischen ihnen wechseln.
{% endcall %}

## Einen Tab und sein Claude umbenennen

Doppelklicke auf einen Tab, um ihn umzubenennen. Läuft Claude darin, bekommt die Session denselben Namen, und du findest sie unter diesem Namen in der Session-Liste und in `claude --resume`. Umgekehrt benennt `/rename` in Claude den Tab um.

- bluemux tippt den Befehl nur dann in Claude ein, wenn Claude gerade nichts tut, die Eingabezeile leer ist und du ein paar Sekunden lang keine Taste gedrückt hast. Bis dahin wartet es; was du gerade tippst, bleibt unberührt.
- Namen, die Claude sich selbst ausdenkt, ändern den Tab nicht.
- Ein Name, der von Claude kam, verschwindet, wenn du im Tab ein anderes Gespräch beginnst. Einer, den du dem Tab gegeben hast, bleibt.
- Haben zwei laufende Sessions denselben Namen, ergänzt Claude den Namen der zweiten um einen Zusatz. Der Tab behält deinen Namen.

Ausschalten kannst du das unter **Einstellungen → Agent → Ein Name für Workspace, Tab und Claude**.

Wenn du einen Workspace, seinen Tab oder die Claude-Sitzung darin (/rename) umbenennst, heißen alle drei so. Ein Workspace mit mehreren Tabs behält seinen eigenen Namen.

**Claude mit Remote Control starten**: Sitzungen, die bluemux startet, kannst du mit deinem Claude-Konto in der Claude-App und auf claude.ai fortsetzen.

## Panels splitten

Tabs teilen sich Bildschirmplatz. Um zwei Dinge gleichzeitig zu sehen, splitte das Panel.

| Aktion | macOS | Linux / Windows |
|---|---|---|
| Nach rechts splitten | <kbd>⌘D</kbd> | <kbd>Ctrl+D</kbd> |
| Nach unten splitten | <kbd>⌘⇧D</kbd> | <kbd>Ctrl+Shift+D</kbd> |

Ein neuer Split erbt das Standard-Verzeichnis des Workspaces und startet mit einem leeren Terminal-Tab. Jedes Panel hat eine eigene Tab-Leiste, sodass das rechte Panel den Diff-Viewer beherbergen kann, während links `claude` läuft.

## Fokus zwischen Panels bewegen

Nutze die Richtungs-Shortcuts — sie laufen den Split-Tree ab, sodass <kbd>⌘⌥→</kbd> selbst aus einem tief verschachtelten Panel beim visuell benachbarten landet.

| Aktion | macOS | Linux / Windows |
|---|---|---|
| Fokus links | <kbd>⌘⌥←</kbd> | <kbd>Ctrl+Alt+←</kbd> |
| Fokus rechts | <kbd>⌘⌥→</kbd> | <kbd>Ctrl+Alt+→</kbd> |
| Fokus oben | <kbd>⌘⌥↑</kbd> | <kbd>Ctrl+Alt+↑</kbd> |
| Fokus unten | <kbd>⌘⌥↓</kbd> | <kbd>Ctrl+Alt+↓</kbd> |

## Größe ändern und ausgleichen

Zieh den Trenner zwischen Panels für Feinkontrolle, oder nutze die Tastatur.

| Aktion | macOS | Linux / Windows |
|---|---|---|
| Nach links | <kbd>⌘⌃⇧←</kbd> | <kbd>Ctrl+Alt+Shift+←</kbd> |
| Nach rechts | <kbd>⌘⌃⇧→</kbd> | <kbd>Ctrl+Alt+Shift+→</kbd> |
| Nach oben | <kbd>⌘⌃⇧↑</kbd> | <kbd>Ctrl+Alt+Shift+↑</kbd> |
| Nach unten | <kbd>⌘⌃⇧↓</kbd> | <kbd>Ctrl+Alt+Shift+↓</kbd> |
| Splits ausgleichen | <kbd>⌘⌥=</kbd> | <kbd>Ctrl+Alt+=</kbd> |

Ausgleichen ist der schnellste Weg, ein Layout zurückzusetzen, das in unbrauchbare Extreme gerutscht ist.

## Bildschirm leeren

<kbd>⌘K</kbd> leert das Terminal des aktuellen Panels — wie in den meisten nativen Terminals. Der Shell-Prozess läuft weiter; nur der sichtbare Buffer wird gelöscht.

| Aktion | macOS | Linux / Windows |
|---|---|---|
| Bildschirm leeren | <kbd>⌘K</kbd> | <kbd>Ctrl+K</kbd> |

## Einfügen

<kbd>Ctrl+V</kbd> fügt unter Linux und Windows Text ein. Enthält die Zwischenablage keinen Text, etwa nur ein Bild, geht die Taste stattdessen an das Programm, sodass Claude Code das Bild selbst übernehmen kann. In vim startet <kbd>Ctrl+Q</kbd> eine Blockauswahl.

## Tabs überleben alles

Einen Tab zu schließen tötet seine tmux-Session. Den *Browser* zu schließen, neu zu laden oder das Netzwerk zu verlieren tut das nicht — jeder Tab läuft auf dem Server weiter. Wieder öffnen, und dieselben Panels, Splits und Tabs sind zurück.

Zur Recovery-Story bei Server-Reboots siehe [Layouts speichern & wiederherstellen](/bluemux/de/docs/save-restore/).

## Wie es weitergeht

- **[Layouts speichern & wiederherstellen](/bluemux/de/docs/save-restore/)** — wie das Layout bestehen bleibt.
- **[Tastenkürzel](/bluemux/de/docs/keyboard-shortcuts/)** — alle Bindings auf einen Blick.
- **[Git-Workflow-Panel](/bluemux/de/docs/git-workflow/)** — ein nützlicher Tab-Typ für einen Split.
