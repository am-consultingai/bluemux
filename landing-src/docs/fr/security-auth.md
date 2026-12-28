---
title: Sécurité & auth
description: Comment bluemux protège votre tableau de bord — mot de passe haché en scrypt, données local-only, et HTTPS pour l'accès externe.
eyebrow: Mobile & distant
permalink: /fr/docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux est auto-hébergé et reste sur votre machine. Pas de serveurs externes, pas de télémétrie, pas de compte cloud. Tout ce qui suit décrit les quelques pièces qui gardent réellement votre tableau de bord.

## Configuration du mot de passe

La première fois que vous ouvrez bluemux, l'écran d'onboarding vous demande de choisir un mot de passe. Après envoi :

- Le mot de passe est haché avec **scrypt** (sel aléatoire de 16 octets, clé dérivée de 64 octets).
- Le hash est écrit dans `~/.bluemux/config.json` sous la forme `scrypt:{sel}:{hash}` — le clair n'est jamais stocké.
- Un `authSecret` séparé (hex aléatoire) est généré et stocké à côté. bluemux l'utilise pour signer le cookie de session émis après login.

Les visites suivantes affichent un écran de login qui vérifie votre mot de passe avec `crypto.timingSafeEqual` contre le hash stocké.

{% call callout('note', 'Longueur du mot de passe') %}
Le minimum est court (4 caractères) pour que les setups localhost-only ne soient pas pénibles. Si vous exposez bluemux à un tailnet — ou ailleurs —, choisissez quelque chose de plus solide. Les logins échoués sont rate-limités à 16 tentatives par 15 minutes par processus.
{% endcall %}

## Réinitialiser le mot de passe

Oublié ? Il vous suffit d'un accès shell sur l'hôte :

```bash
rm ~/.bluemux/config.json
```

Redémarrez bluemux (`pnpm start`, `npx bluemux@latest`, ou la méthode que vous avez utilisée) et l'écran d'onboarding réapparaît pour que vous puissiez choisir un nouveau mot de passe.

Cela efface les autres paramètres stockés dans le même fichier (thème, locale, taille de police, toggle notifications, etc.). Vos espaces de travail et onglets vivent dans `workspaces.json` et le répertoire `workspaces/`, donc les mises en page sont préservées.

## Requêtes venant d'autres sites

Votre navigateur envoie aussi le cookie de session quand une page servie sur un autre port du même ordinateur appelle bluemux. bluemux vérifie donc d'où vient chaque requête : les WebSockets et tout ce qui modifie quelque chose ne sont acceptés que depuis les propres pages de bluemux. La CLI et les hooks utilisent un token à la place.

Les autres sites ne peuvent pas non plus afficher bluemux dans leurs propres pages (dans une frame).

Si un reverse proxy transmet l'hôte sans son port, comme le fait `$host` dans nginx, seuls les noms sont comparés, et d'autres services sous le même nom peuvent passer. Utilisez `$http_host`.

Tant que le premier mot de passe n'est pas défini, la configuration initiale ne fonctionne que si vous ouvrez bluemux via `localhost`, une adresse IP ou un nom en `.ts.net`. Sur un serveur démarré avec `INIT_PASSWORD`, elle fonctionne à n'importe quelle adresse, une fois que vous êtes connecté avec ce mot de passe.

## Fichiers ouverts depuis le terminal

On ne peut pas se fier à ce qu'affiche un terminal : <kbd>Ctrl</kbd> + clic n'ouvre donc qu'une liste fixe de types de fichiers, et tout ce qui pourrait s'exécuter est seulement affiché dans son dossier. Les pages web (`html`) font partie de la liste, et leurs scripts s'exécutent dans votre navigateur comme ceux de n'importe quelle page téléchargée. Voir [Intégration éditeur](/bluemux/fr/docs/editor-integration/).

## HTTPS pour l'accès externe

Le bind par défaut est `localhost`, servi en HTTP simple. C'est OK sur la même machine — mais dès que vous atteignez bluemux depuis un autre appareil, vous devriez être en HTTPS.

- **Tailscale Serve** est le chemin recommandé : chiffrement WireGuard plus certs Let's Encrypt automatiques. Voir [Accès Tailscale](/bluemux/fr/docs/tailscale/).
- **Reverse proxy** (Nginx, Caddy, etc.) marche aussi, tant que vous transmettez les en-têtes WebSocket `Upgrade` et `Connection` ainsi que le `Host` d'origine.

iOS Safari demande de plus HTTPS pour l'installation PWA et l'enregistrement Web Push. Voir [Configuration PWA](/bluemux/fr/docs/pwa-setup/) et [Web Push](/bluemux/fr/docs/web-push/).

## Ce qui vit dans `~/.bluemux/`

Tout est local. Les permissions sur les fichiers sensibles sont `0600`.

| Fichier | Ce qu'il contient |
|---|---|
| `config.json` | hash scrypt du mot de passe, secret de session, préférences app |
| `workspaces.json` + `workspaces/` | liste d'espaces et mises en page volet/onglet par espace |
| `vapid-keys.json` | paire de clés VAPID Web Push (auto-générée) |
| `push-subscriptions.json` | souscriptions push par appareil |
| `cli-token` | token partagé pour que hooks/CLI parlent au serveur local |
| `pmux.lock` | lock d'instance unique (`pid`, `port`, `startedAt`, `procId`) |
| `logs/` | fichiers de log pino tournants |

Pour l'inventaire complet et le tableau de reset, voir le listing source-of-truth dans [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md).

## Pas de télémétrie

bluemux ne fait aucune requête sortante de lui-même. Les seuls appels réseau qu'il initie sont :

- Les notifications Web Push auxquelles vous avez souscrit, envoyées via les services push d'OS.
- Ce que fait la CLI Claude elle-même — c'est entre vous et Anthropic, pas bluemux.

Code et données de session ne quittent jamais votre machine.

## Pour aller plus loin

- **[Accès Tailscale](/bluemux/fr/docs/tailscale/)** — le chemin sûr vers le HTTPS externe.
- **[Configuration PWA](/bluemux/fr/docs/pwa-setup/)** — une fois l'auth réglée, installer sur l'écran d'accueil.
- **[Notifications Web Push](/bluemux/fr/docs/web-push/)** — alertes en arrière-plan.
