---
title: Installation
description: Options d'installation — npx, global, app native macOS ou depuis les sources.
eyebrow: Commencer
permalink: /fr/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

Si vous avez exécuté `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` dans le [Démarrage rapide](/bluemux/fr/docs/quickstart/) et que cela vous suffit, c'est terminé. Cette page est destinée à celles et ceux qui veulent une installation persistante, une application desktop ou exécuter depuis les sources.

## Prérequis

- **macOS 13+ ou Linux** — Windows n'est pas pris en charge. WSL2 fonctionne en général, mais ne fait pas partie de notre matrice de tests.
- **[Node.js](https://nodejs.org) 20 ou plus récent** — vérifiez avec `node -v`.
- **[tmux](https://github.com/tmux/tmux)** — toute version 3.0+ convient.

## Méthodes d'installation

### npx (sans installation)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

Télécharge bluemux au premier lancement et le met en cache dans `~/.npm/_npx/`. Idéal pour essayer ou pour un usage ponctuel sur une machine distante. Chaque exécution utilise la dernière version publiée.

### Installation globale

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm et yarn fonctionnent de la même façon (`pnpm add -g bluemux` / `yarn global add bluemux`). Démarre plus vite ensuite parce qu'il n'y a plus rien à résoudre. Mise à jour avec `cd ~/bluemux && git pull && ./setup.sh`.

Le binaire est aussi disponible sous le nom plus court `pmux`.

### Application native macOS

Téléchargez le dernier `.dmg` depuis [Releases](https://github.com/am-consultingai/bluemux/releases/latest) — des builds Apple Silicon et Intel sont fournis. La mise à jour automatique est intégrée.

L'application embarque Node, tmux et le serveur bluemux, et ajoute :

- Une icône dans la barre de menu indiquant l'état du serveur
- Des notifications natives (distinctes des Web Push)
- Le démarrage automatique à la connexion (à activer dans **Paramètres → Général**)

### Exécuter depuis les sources

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

Pour le développement (rechargement à chaud) :

```bash
pnpm dev
```

## Port et variables d'environnement

bluemux écoute sur **28022** (web + ssh, pour la blague). Vous pouvez le changer avec `PORT` :

```bash
PORT=9000 bluemux
```

Le logging se contrôle avec `LOG_LEVEL` (par défaut `info`) et `LOG_LEVELS` pour des surcharges par module :

```bash
LOG_LEVEL=debug bluemux
# debug uniquement le module de hook Claude
LOG_LEVELS=hooks=debug bluemux
# plusieurs modules à la fois
LOG_LEVELS=hooks=debug,status=warn bluemux
```

Niveaux disponibles : `trace` · `debug` · `info` · `warn` · `error` · `fatal`. Les modules absents de `LOG_LEVELS` retombent sur `LOG_LEVEL`.

Voir [Ports & variables d'environnement](/bluemux/fr/docs/ports-env-vars/) pour la liste complète.

## Démarrage automatique

{% call callout('tip', 'Option la plus simple') %}
Si vous utilisez l'application macOS, activez **Paramètres → Général → Lancer à la connexion**. Pas de script à écrire.
{% endcall %}

Sous Linux avec systemd, et dans WSL, une seule commande suffit. Il faut une installation globale, pas `npx`. Dans un clone du dépôt, lancez d'abord `pnpm build` et utilisez `node bin/bluemux.js` au lieu de `bluemux` :

```bash
bluemux service install
```

bluemux démarre alors avec l'ordinateur et continue de tourner après la fermeture de votre session. `PORT` et `HOST` sont enregistrés s'ils sont définis au moment où vous lancez la commande. Redémarrer ou arrêter le service laisse vos terminaux en marche.

Dans WSL, la commande place aussi un petit script, `bluemux-<distribution>.vbs`, dans le dossier Démarrage de Windows. Ce script ouvre WSL en arrière-plan quand vous ouvrez votre session Windows, car WSL ne démarre pas et ne reste pas ouvert tout seul.

| Commande | Effet |
|---|---|
| `bluemux service status` | Indique si le service est installé et en cours d'exécution |
| `bluemux service uninstall` | Annule l'installation ; les terminaux et les données restent |
| `systemctl --user restart bluemux` | Redémarre bluemux |

Relancez `bluemux service install` après une mise à jour de bluemux ou un changement de version de Node.js. La commande redémarre bluemux et garde les valeurs enregistrées de `PORT` et `HOST`. Après `wsl --shutdown`, ouvrez le script du dossier Démarrage ou reconnectez-vous à Windows.

Sur macOS sans l'application, encapsulez `bluemux` dans launchd.

## Mise à jour

| Méthode | Commande |
|---|---|
| npx | automatique (dernière version à chaque exécution) |
| npm global | `cd ~/bluemux && git pull && ./setup.sh` |
| App macOS | automatique (mise à jour au lancement) |
| Depuis les sources | `git pull && pnpm install && pnpm start` |

## Désinstallation

```bash
bluemux service uninstall         # s'il démarre avec l'ordinateur
npm uninstall -g bluemux          # ou pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # efface paramètres et données de session
```

L'application native se glisse dans la Corbeille comme d'habitude. Voir [Répertoire de données](/bluemux/fr/docs/data-directory/) pour le détail de ce qui est stocké dans `~/.bluemux/`.
