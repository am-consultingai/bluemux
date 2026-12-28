---
title: Première session
description: Visite guidée du tableau de bord — d'un espace de travail vide à votre première session Claude, opérationnelle et surveillée.
eyebrow: Commencer
permalink: /fr/docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux tourne déjà (sinon, voir le [Démarrage rapide](/bluemux/fr/docs/quickstart/)). Cette page explique ce que fait réellement l'interface, pour que les premières minutes paraissent moins abstraites.

## Le tableau de bord

Quand vous ouvrez `http://localhost:28022`, vous arrivez sur un **espace de travail**. Pensez-y comme à un dossier d'onglets liés — un pour le projet sur lequel vous travaillez avec Claude, un autre pour la doc que vous rédigez, un autre encore pour du shell ad hoc.

La mise en page :

- **Barre latérale gauche** — espaces de travail et sessions, badges de statut Claude, widget de limite, notes, statistiques
- **Zone principale** — volets dans l'espace de travail courant ; chaque volet peut contenir plusieurs onglets
- **Barre du haut** — nom de l'espace, contrôles de division, paramètres

Basculer la barre latérale à tout moment avec <kbd>⌘B</kbd>. Changer de mode Espace/Sessions avec <kbd>⌘⇧B</kbd>.

## Créer un espace de travail

Le premier lancement vous donne un espace par défaut. Pour en ajouter un autre :

1. Cliquez sur **+ Workspace** dans la barre latérale, ou pressez <kbd>⌘N</kbd>.
2. Choisissez un dossier. Les dossiers correspondants s'affichent pendant la saisie ; <kbd>Tab</kbd> complète le nom comme dans un terminal, et les dossiers déjà utilisés apparaissent en haut.
3. **Ouvrir Claude** (<kbd>Enter</kbd>) y démarre Claude ; **Ouvrir un terminal** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>) ouvre un simple shell.

Vous pouvez réordonner et renommer les espaces plus tard en les glissant dans la barre latérale.

## Ouvrir votre premier onglet

L'espace s'ouvre avec ce seul onglet. Ajoutez-en d'autres avec <kbd>⌘T</kbd> ou avec le bouton **+** dans la barre d'onglets.

Choisissez ce qu'il doit exécuter :

- **Terminal** — un shell vide. Idéal pour `vim`, `docker`, des scripts.
- **Claude** — un terminal avec `claude` déjà en cours d'exécution.

{% call callout('tip', 'Taper claude marche aussi') %}
Si vous lancez `claude` vous-même dans un onglet Terminal, bluemux le remarque et affiche son statut de la même façon.
{% endcall %}

## Lire le statut de session

Regardez votre espace de travail dans la **barre latérale**. Il indique combien de sessions vous attendent, sont en cours ou sont terminées. Chaque onglet affiche l'un de ces états :

| État | Signification |
|---|---|
| **Inactif** (pas de point ; un anneau gris dans la barre latérale) | Claude attend votre saisie. |
| **Occupé** (spinner) | Claude travaille — lecture de fichiers, exécution d'outils. |
| **Saisie requise** (orange) | Claude attend une autorisation ou a posé une question. |
| **À examiner** (violet) | Travail terminé, Claude s'est arrêté ; il y a quelque chose à vérifier. |

Les transitions sont quasi instantanées. Voir [Statut de session](/bluemux/fr/docs/session-status/) pour le détail de la détection.

## Répondre à une demande de permission

Quand Claude veut exécuter un outil ou modifier un fichier, l'onglet et son espace de travail passent à l'orange. Si vous avez activé les notifications et que bluemux n'est ouvert sur aucun écran, votre téléphone vous prévient. Répondez dans le terminal de Claude avec les touches numériques. Plus de détails dans [Invites de permission](/bluemux/fr/docs/permission-prompts/).

## Diviser et naviguer

Une fois un onglet en cours, essayez :

- <kbd>⌘D</kbd> — diviser le volet courant à droite
- <kbd>⌘⇧D</kbd> — diviser vers le bas
- <kbd>⌘⌥←/→/↑/↓</kbd> — déplacer le focus entre les divisions
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — onglet précédent / suivant

Liste complète sur la page [Raccourcis clavier](/bluemux/fr/docs/keyboard-shortcuts/).

## Sauvegarde et restauration

Fermez le navigateur. Vos onglets ne disparaissent pas — tmux les maintient ouverts sur le serveur. Revenez une heure plus tard (ou une semaine) et bluemux restaure exactement la même mise en page, y compris les ratios de division et les répertoires de travail.

Même un redémarrage du serveur est récupérable : au démarrage, bluemux lit la mise en page sauvegardée dans `~/.bluemux/workspaces.json`, relance les shells dans les bons répertoires et vous demande lesquelles des conversations Claude ouvertes restaurer.

## Y accéder depuis votre téléphone

Exécutez :

```bash
tailscale serve --bg 28022
```

Sur votre téléphone, ouvrez `https://<machine>.<tailnet>.ts.net`, touchez **Partager → Sur l'écran d'accueil**, et accordez la permission de notifications. Vous recevez désormais des alertes push pour les états **saisie requise** et **à examiner** même quand l'onglet est fermé.

Pas-à-pas complet : [Configuration PWA](/bluemux/fr/docs/pwa-setup/) · [Web Push](/bluemux/fr/docs/web-push/) · [Tailscale](/bluemux/fr/docs/tailscale/).

## Pour aller plus loin

- **[Raccourcis clavier](/bluemux/fr/docs/keyboard-shortcuts/)** — tous les raccourcis dans un seul tableau.
- **[Compatibilité navigateur](/bluemux/fr/docs/browser-support/)** — matrice de compatibilité, en particulier iOS Safari 16.4+.
- Explorez la barre latérale : **Notes** (<kbd>⌘⇧E</kbd>) pour le rapport quotidien IA, **Stats** (<kbd>⌘⇧U</kbd>) pour les analyses d'usage.
