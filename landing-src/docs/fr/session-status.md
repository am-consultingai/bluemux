---
title: Statut de session
description: Comment bluemux sait si Claude ou Codex travaille, vous attend ou a terminé.
eyebrow: Claude Code & Codex
permalink: /fr/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

Chaque onglet où tourne Claude, et chaque onglet Codex, vous indique d'un coup d'œil ce qu'il fait, et son espace de travail en fait le total : « 1 vous attend », « 2 en cours », « 1 terminée ». Cette page explique d'où viennent ces états.

## Les quatre états

| État | Indicateur | Signification |
|---|---|---|
| **Inactif** | aucun sur l'onglet, anneau gris dans la barre latérale | Claude attend votre prochain prompt. |
| **Occupé** | spinner | Claude traite — lit, édite, exécute des outils. |
| **Saisie requise** | pulsation orange | Une invite de permission ou une question vous attend. |
| **À examiner** | pulsation violette | Claude a fini et il y a quelque chose à vérifier. |

Une cinquième valeur, **inconnu**, apparaît brièvement pour les onglets qui étaient `busy` au redémarrage du serveur. Elle se résout d'elle-même dès que bluemux peut revérifier la session.

## D'où viennent les états

**Claude** écrit un petit fichier pour chaque session en cours sous `~/.claude/sessions/`, avec son statut et le terminal dans lequel elle tourne. bluemux lit ces fichiers : peu importe donc que vous ayez lancé Claude depuis bluemux ou tapé `claude` vous-même. Les anciennes versions de Claude qui n'y indiquent pas de statut sont suivies par des hooks, dont seul dispose un Claude lancé depuis bluemux.

**Codex** communique son état par des hooks que bluemux ajoute au lancement de Codex.

« À examiner » signifie que Claude ou Codex a réellement répondu. Si vous pressez <kbd>Esc</kbd>, ou exécutez une commande sans réponse, l'onglet redevient inactif sans notification.

Une vérification plus lente, toutes les 30–60 secondes, rattrape les changements manqués et repère les sessions dont le processus a été tué.

## Après un redémarrage du serveur

Une session qui s'est terminée pendant que bluemux était arrêté apparaît comme **à examiner**. Rien de ce qui s'est passé entre-temps n'envoie de push ; vous n'êtes prévenu que des *nouveaux* événements.

## Où l'état apparaît

- Espace de travail dans la barre latérale, en toutes lettres ; surligné en orange tant que quelque chose vous attend, sauf si c'est l'espace ouvert
- Point sur chaque onglet
- Compteurs sur l'icône cloche et feuille de notifications
- Titre de l'onglet du navigateur (compte les éléments demandant attention)
- Notifications Web Push et desktop pour `needs-input` et `ready-for-review`

## Pour aller plus loin

- **[Invites de permission](/bluemux/fr/docs/permission-prompts/)** — que faire quand une session vous attend.
- **[Vue de session en direct](/bluemux/fr/docs/live-session-view/)** — comment Claude et Codex apparaissent dans un onglet.
- **[Première session](/bluemux/fr/docs/first-session/)** — la visite du tableau de bord, en contexte.
