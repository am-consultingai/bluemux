---
title: Vue de session en direct
description: Claude tourne dans un onglet de terminal avec un statut en direct ; les onglets Codex ajoutent une vue de chat où messages, appels d'outils et invites sont disposés en événements.
eyebrow: Claude Code & Codex
permalink: /fr/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude et Codex tournent tous deux dans tmux sur le serveur. Ce que vous en voyez dans le navigateur diffère.

## Claude

Claude tourne dans un onglet de terminal normal, avec sa propre interface. bluemux ajoute ce qu'un terminal ne peut pas montrer : le [statut](/bluemux/fr/docs/session-status/) sur l'onglet et l'espace de travail, et une notification quand Claude a fini ou a besoin de vous.

Que vous lanciez Claude depuis le menu nouvel onglet ou que vous tapiez `claude` dans un shell, le résultat est le même.

## Onglets Codex

Un onglet Codex remplace le terminal brut par une vue de chat de la même session :

| Type | Ce qui est affiché |
|---|---|
| **Message utilisateur** | Votre prompt sous forme de bulle de chat. |
| **Message assistant** | La réponse, rendue en Markdown. |
| **Appel d'outil** | Le nom de l'outil, les arguments clés et la réponse. |
| **Invite de permission** | Les options que propose Codex, pour répondre d'un clic. |

Les nouvelles entrées apparaissent à mesure que Codex les écrit. La vue défile toute seule quand vous êtes en bas et reste en place quand vous remontez ; les entrées plus anciennes se chargent à la demande.

Le terminal est toujours là : sur ordinateur, il se trouve sous le chat, et vous pouvez passer l'onglet en **Terminal** dans son menu de mode. Changer de mode ne redémarre rien.

{% call callout('tip', 'Sauter à la saisie') %}
Pressez <kbd>⌘I</kbd> pour focaliser la barre de saisie en bas. Pour interrompre Codex, cliquez sur le bouton d'arrêt qui s'y trouve.
{% endcall %}

## Pour aller plus loin

- **[Invites de permission](/bluemux/fr/docs/permission-prompts/)** — comment vous êtes prévenu, et où vous répondez.
- **[Statut de session](/bluemux/fr/docs/session-status/)** — d'où vient le statut.
- **[Prompts rapides & pièces jointes](/bluemux/fr/docs/quick-prompts-attachments/)** — ce que la barre de saisie peut faire.
