---
title: Référence CLI
description: Chaque sous-commande et flag des binaires bluemux et pmux.
eyebrow: Référence
permalink: /fr/docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

`bluemux` propose deux façons d'utiliser le binaire : comme démarreur de serveur (`bluemux` / `bluemux start`) et comme wrapper d'API HTTP (`bluemux <sous-commande>`) qui parle à un serveur en cours d'exécution. L'alias court `pmux` est identique.

## Deux rôles, un binaire

| Forme | Ce qu'elle fait |
|---|---|
| `bluemux` | Démarre le serveur. Comme `bluemux start`. |
| `bluemux <sous-commande>` | Parle à l'API HTTP CLI d'un serveur en cours. |
| `pmux ...` | Alias pour `bluemux ...`. |

Le dispatcher dans `bin/bluemux.js` décortique le premier argument : les sous-commandes connues routent vers `bin/cli.js`, n'importe quoi d'autre (ou rien) lance le serveur.

## Démarrer le serveur

```bash
bluemux              # défaut
bluemux start        # pareil, explicite
PORT=9000 bluemux    # port personnalisé
HOST=all bluemux     # bind partout
```

Voir [Ports & variables d'environnement](/bluemux/fr/docs/ports-env-vars/) pour la surface env complète.

Le serveur affiche ses URL bindées, le mode et le statut auth :

```
  ⚡ bluemux  v0.x.x
  ➜  Available on:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Mode:   production
  ➜  Auth:   configured
```

Si `28022` est déjà pris, le serveur s'arrête avec une erreur.

## Sous-commandes

Toutes les sous-commandes sauf `service` demandent un serveur en cours. Elles lisent le port depuis `~/.bluemux/port` et le token d'auth depuis `~/.bluemux/cli-token`, tous deux écrits automatiquement au démarrage du serveur.

| Commande | Rôle |
|---|---|
| `bluemux workspaces` | Liste les espaces de travail |
| `bluemux tab list [-w WS]` | Liste les onglets (optionnellement scopés à un espace) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | Crée un nouvel onglet |
| `bluemux tab send -w WS TAB_ID CONTENT...` | Envoie une saisie à un onglet |
| `bluemux tab status -w WS TAB_ID` | Inspecte le statut d'un onglet |
| `bluemux tab result -w WS TAB_ID` | Capture le contenu courant du volet de l'onglet |
| `bluemux tab close -w WS TAB_ID` | Ferme un onglet |
| `bluemux tab browser ...` | Pilote un onglet `web-browser` (Electron uniquement) |
| `bluemux api-guide` | Affiche la référence complète de l'API HTTP |
| `bluemux service install \| uninstall \| status` | [Démarre bluemux avec l'ordinateur](/bluemux/fr/docs/installation/#démarrage-automatique) (Linux avec systemd, WSL) |
| `bluemux help` | Affiche l'usage |

La sortie est en JSON sauf indication. `--workspace` et `-w` sont interchangeables.

### Types de panneau `tab create`

Le flag `-t` / `--type` choisit le type de panneau. Valeurs valides :

| Valeur | Panneau |
|---|---|
| `terminal` | Shell simple |
| `claude-code` | Onglet de terminal avec `claude` déjà en cours |
| `codex-cli` | Onglet Codex |
| `agent-sessions` | Liste des sessions Claude et Codex récentes |
| `web-browser` | Navigateur intégré (Electron uniquement) |
| `diff` | Panneau Git diff |

Sans `-t`, vous obtenez un terminal simple.

### Sous-commandes `tab browser`

Elles ne fonctionnent que quand le type de panneau de l'onglet est `web-browser`, et uniquement dans l'app Electron macOS — le pont retourne 503 sinon.

| Sous-commande | Ce qu'elle retourne |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | URL courante + titre de page |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG. Avec `-o` sauve sur disque ; sans, retourne du base64. `--full` capture la page entière. |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | Entrées console récentes (ring buffer, 500 entrées) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | Entrées réseau récentes ; `--request ID` récupère un corps |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | Évalue une expression JS et sérialise le résultat |

## Exemples

```bash
# Trouver votre espace
bluemux workspaces

# Lancer Claude dans un nouvel onglet de l'espace ws-MMKl07
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# Lui envoyer un prompt (TAB_ID vient de `tab list`)
bluemux tab send -w ws-MMKl07 tb-abc "Refactor src/lib/auth.ts to remove the cookie path"

# Surveiller son état
bluemux tab status -w ws-MMKl07 tb-abc

# Snapshot du volet
bluemux tab result -w ws-MMKl07 tb-abc

# Capture pleine page d'un onglet web-browser
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## Authentification

Chaque sous-commande envoie `x-pmux-token: $(cat ~/.bluemux/cli-token)` et est vérifiée côté serveur via `timingSafeEqual`. Le fichier `~/.bluemux/cli-token` est généré au premier démarrage du serveur avec `randomBytes(32)` et stocké en mode `0600`.

Si vous devez piloter la CLI depuis un autre shell ou un script qui ne voit pas `~/.bluemux/`, réglez les variables d'env à la place :

| Variable | Défaut | Effet |
|---|---|---|
| `PMUX_PORT` | contenu de `~/.bluemux/port` | Port auquel la CLI parle |
| `PMUX_TOKEN` | contenu de `~/.bluemux/cli-token` | Token bearer envoyé en `x-pmux-token` |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
Le token CLI accorde un accès complet au serveur. Traitez-le comme un mot de passe. Ne le collez pas dans un chat, ne le commitez pas, ne l'exposez pas comme env var de build. Pour le faire tourner, supprimez `~/.bluemux/cli-token` et redémarrez le serveur.
{% endcall %}

## update-notifier

`bluemux` vérifie npm pour une version plus récente à chaque lancement (via `update-notifier`) et affiche une bannière s'il en existe une. Désactivable avec `NO_UPDATE_NOTIFIER=1` ou n'importe lequel des [opt-out standard `update-notifier`](https://github.com/yeoman/update-notifier#user-settings).

## API HTTP complète

`bluemux api-guide` affiche la référence complète de l'API HTTP pour chaque endpoint `/api/cli/*`, y compris les corps de requête et formes de réponse — utile quand vous voulez piloter bluemux directement depuis `curl` ou un autre runtime.

## Pour aller plus loin

- **[Ports & variables d'environnement](/bluemux/fr/docs/ports-env-vars/)** — `PMUX_PORT` / `PMUX_TOKEN` dans la surface env plus large.
- **[Architecture](/bluemux/fr/docs/architecture/)** — à quoi la CLI parle vraiment.
- **[Dépannage](/bluemux/fr/docs/troubleshooting/)** — quand la CLI dit « le serveur tourne-t-il ? ».
