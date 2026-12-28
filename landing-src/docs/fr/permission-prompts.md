---
title: Invites de permission
description: bluemux vous prévient sur tous vos appareils quand Claude Code ou Codex attend votre permission, pour qu'aucune tâche ne reste bloquée sans que vous le sachiez.
eyebrow: Claude Code & Codex
permalink: /fr/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code et Codex s'arrêtent et attendent quand ils ont besoin de votre permission, par exemple pour exécuter une commande ou écrire un fichier. bluemux fait en sorte que vous le remarquiez.

## Comment vous êtes prévenu

- L'onglet et son espace de travail passent en **saisie requise** (orange), et l'espace affiche « 1 vous attend ».
- Avec les notifications activées, vos appareils reçoivent un push, même si le navigateur est fermé. Le toucher ouvre l'onglet qui attend. Tant que bluemux est ouvert devant vous sur un appareil, aucun push n'est envoyé.

## Répondre à Claude

Claude pose sa question dans son terminal, c'est donc là que vous répondez : avec les touches numériques, ou avec les flèches et <kbd>Enter</kbd>. Sur un téléphone, utilisez la barre de touches sous le terminal.

Une fois que vous avez répondu, le statut repasse de lui-même à **occupé**.

## Répondre à Codex

Dans un onglet Codex, l'invite apparaît dans la vue de chat. Cliquez sur une option pour répondre. Si les options ne peuvent pas être lues, passez l'onglet en **Terminal** et répondez-y.

{% call callout('tip', 'Approuver depuis votre téléphone') %}
Mettez en place [Tailscale + PWA](/bluemux/fr/docs/quickstart/) pour recevoir le push et répondre loin de votre bureau.
{% endcall %}

## Pour aller plus loin

- **[Statut de session](/bluemux/fr/docs/session-status/)** — ce que signifie **saisie requise** et comment cet état est détecté.
- **[Notifications Web Push](/bluemux/fr/docs/web-push/)** — activer les alertes sur chaque appareil.
- **[Compatibilité navigateur](/bluemux/fr/docs/browser-support/)** — exigences Web Push (notamment iOS Safari 16.4+).
