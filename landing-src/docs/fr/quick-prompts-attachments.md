---
title: Prompts rapides & pièces jointes
description: Une bibliothèque de prompts enregistrés, glisser-déposer d'images, pièces jointes et historique de messages réutilisable — tout depuis la barre de saisie des onglets Codex.
eyebrow: Codex
permalink: /fr/docs/quick-prompts-attachments/index.html
---
{% from "docs/callouts.njk" import callout %}

Cette page concerne les **onglets Codex**. Claude tourne dans un onglet de terminal et a sa propre saisie ; sur ordinateur, vous pouvez déposer des images sur ce terminal.

La barre de saisie sous la vue de chat est plus qu'un textarea. C'est là que vivent les prompts enregistrés, les pièces jointes et l'historique de messages, pour que ce que vous tapez dix fois par jour cesse de vous coûter dix frappes par jour.

## Prompts rapides

Les prompts rapides sont de courtes entrées nommées stockées dans `~/.bluemux/quick-prompts.json`. Ils apparaissent comme des chips sous la barre de saisie — un clic place le prompt dans la saisie, prêt à être envoyé.

Deux préréglages sont livrés et peuvent être désactivés à tout moment :

- **Commit**
- **Simplify**

Ajoutez les vôtres depuis **Paramètres → Prompts rapides** :

1. Cliquez sur **Ajouter un prompt**.
2. Donnez-lui un nom (le label du chip) et un corps (le texte à insérer).
3. Glissez pour réordonner. Désactivez pour cacher sans supprimer.

Tout ce que vous tapez dans le corps est inséré tel quel — y compris les prompts multi-lignes ou les requêtes templatisées comme « Explique le fichier ouvert dans l'éditeur et propose une amélioration. »

## Glisser-déposer d'images

Déposez un fichier image (PNG, JPG, WebP, etc.) n'importe où sur la barre de saisie pour l'attacher. bluemux upload le fichier dans un chemin temporaire sur le serveur et insère automatiquement une référence dans votre prompt.

Vous pouvez aussi :

- **Coller** une image directement depuis le presse-papiers
- **Cliquer le trombone** pour ouvrir un dialogue de fichier
- Attacher **jusqu'à 20 fichiers** par message

Une bande de miniatures apparaît au-dessus de la saisie pendant que les pièces jointes sont en attente. Chaque miniature a une croix pour la retirer avant l'envoi.

## Autres pièces jointes

Le même trombone marche pour les fichiers non-image — markdown, JSON, CSV, fichiers source, n'importe quoi. bluemux les met dans un répertoire temporaire et insère le chemin pour que Codex puisse les lire dans le cadre de la requête.

C'est le moyen le plus simple de partager quelque chose que Codex ne peut pas atteindre seul, comme une stack trace collée depuis une autre machine ou un fichier de config d'un autre projet.

## Adapté au mobile

Les pièces jointes et le trombone sont en pleine taille sur téléphone. Déposez une copie d'écran depuis la feuille de partage iOS, ou utilisez le bouton appareil photo (Android) pour attacher une photo directement depuis la pellicule.

La barre de saisie se réagence pour les écrans étroits — les chips deviennent un défilement horizontal, le textarea grossit jusqu'à cinq lignes avant de scroller.

## Historique de messages

Chaque prompt que vous avez envoyé dans un espace est gardé dans un historique par espace. Pour en réutiliser un, ouvrez l'**Historique des messages**, une liste cherchable.

Les vieilles entrées peuvent être supprimées depuis le sélecteur. L'historique est stocké à côté des autres données d'espace dans `~/.bluemux/`, jamais envoyé hors de la machine.

## Clavier

| Touche | Action |
|---|---|
| <kbd>⌘I</kbd> | Focaliser la saisie depuis n'importe où dans la vue de session |
| <kbd>Enter</kbd> | Envoyer |
| <kbd>⇧Enter</kbd> | Insérer un saut de ligne |
| <kbd>Esc</kbd> | Quitter la barre de saisie et focaliser le terminal |

## Pour aller plus loin

- **[Vue de session en direct](/bluemux/fr/docs/live-session-view/)** — où vos prompts et les réponses apparaissent.
- **[Raccourcis clavier](/bluemux/fr/docs/keyboard-shortcuts/)** — le tableau complet.
- **[Invites de permission](/bluemux/fr/docs/permission-prompts/)** — ce qui se passe après l'envoi d'une requête nécessitant approbation.
