---
title: Sauvegarder & restaurer les mises en page
description: Pourquoi vos onglets reviennent exactement là où vous les avez laissés, même après un redémarrage du serveur.
eyebrow: Espaces de travail & terminal
permalink: /fr/docs/save-restore/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux est conçu autour de l'idée que fermer un onglet dans votre navigateur ne devrait pas mettre fin à une session. Deux pièces travaillent de concert : tmux maintient les shells en vie, et `~/.bluemux/workspaces.json` se souvient de la mise en page.

## Ce qui est persisté

Tout ce qui est visible dans un espace de travail :

- Onglets et leur ordre
- Divisions de volets et leurs ratios
- Ce que chaque onglet affiche — Terminal, Codex, Diff, Navigateur web
- Répertoire de travail de chaque shell
- Groupes d'espaces, noms et ordre

`workspaces.json` est mis à jour de manière transactionnelle à chaque changement de mise en page, le fichier reflète donc toujours l'état courant. Voir [Répertoire de données](/bluemux/fr/docs/data-directory/) pour la cartographie sur disque.

## Fermer le navigateur

Fermez l'onglet, rafraîchissez ou rabattez le capot du portable. Rien de tout cela ne tue les sessions.

Chaque shell vit dans une session tmux sur le socket dédié `purple` — totalement isolé de votre `~/.tmux.conf` personnel. Rouvrez `http://localhost:28022` une heure plus tard et le WebSocket se rattache à la même session tmux, rejoue le scrollback et redonne le PTY actif à xterm.js.

Vous ne restaurez rien ; vous vous reconnectez.

{% call callout('tip', 'Pareil sur mobile') %}
Idem sur le téléphone. Fermez la PWA, verrouillez l'appareil, revenez le lendemain — le tableau de bord se rattache avec tout en place.
{% endcall %}

## Récupérer après un redémarrage du serveur

Un redémarrage tue bien les processus tmux — ce sont juste des processus OS. bluemux gère ça au démarrage suivant :

1. **Lecture de la mise en page** — `workspaces.json` décrit chaque espace, volet et onglet.
2. **Question sur Claude** — quand vous ouvrez bluemux, *Restaurer la session précédente ?* liste les conversations Claude qui étaient ouvertes, que vous les ayez lancées depuis le menu ou en tapant `claude`. Restaurez-les toutes ou seulement certaines ; chacune reprend avec `claude --resume {sessionId}` dans son propre dossier et son propre onglet.
3. **Recréation des terminaux** — un terminal classique redémarre dans son répertoire de travail sauvegardé quand vous ouvrez son onglet.

Si vous choisissez **Pas maintenant**, rien n'est perdu : chacun de ces onglets propose lui-même **Restaurer la conversation**, et la question revient au prochain démarrage. **Ne pas restaurer** les oublie ; elles restent dans la liste des sessions. Une conversation que vous aviez quittée avant le redémarrage n'est pas listée.

Dans **Paramètres → Agent → Conversations après un redémarrage**, vous pouvez aussi choisir de les rouvrir toutes sans question, ou de n'en rouvrir aucune.

Claude est restauré avec les options de bluemux. Celles que vous avez tapées vous-même, comme un autre modèle, ne sont pas conservées.

## Ce qui ne revient pas

Quelques choses ne peuvent pas être persistées :

- **État shell en mémoire** — variables d'environnement définies, jobs en arrière-plan, REPL en cours de réflexion.
- **Processus au premier plan autres que `claude`** — buffers `vim`, `htop`, `docker logs -f`. Le shell est de retour dans le même répertoire ; le processus, non.

C'est le contrat tmux standard : le shell survit, les processus à l'intérieur pas forcément.

## Contrôle manuel

Vous n'avez normalement pas besoin d'y toucher, mais pour les curieux :

- Le socket tmux s'appelle `purple`. Inspectez avec `tmux -L bluemux ls`.
- Les sessions sont nommées `pt-{workspaceId}-{paneId}-{tabId}`.
- Éditer `workspaces.json` pendant que bluemux tourne n'est pas sûr — le serveur le tient ouvert et écrit dedans.

Pour aller plus loin (protocole binaire, backpressure, surveillance JSONL), voir [Comment ça marche](/bluemux/#how) sur la page d'accueil.

## Pour aller plus loin

- **[Espaces de travail & groupes](/bluemux/fr/docs/workspaces-groups/)** — ce qui est sauvegardé par espace.
- **[Onglets & volets](/bluemux/fr/docs/tabs-panes/)** — ce qui est sauvegardé par onglet.
- **[Compatibilité navigateur](/bluemux/fr/docs/browser-support/)** — particularités connues sur les onglets en arrière-plan mobile et les reconnexions.
