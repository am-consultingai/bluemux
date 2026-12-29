---
title: Instalación
description: Opciones de instalación — npx, global, app nativa de macOS o desde el código fuente.
eyebrow: Primeros pasos
permalink: /es/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

Si ejecutaste `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` en [Inicio rápido](/bluemux/es/docs/quickstart/) y con eso te bastó, ya está. Esta página es para quien quiera una instalación persistente, una app de escritorio, o ejecutarlo desde el código fuente.

## Requisitos

- **macOS 13+ o Linux** — Windows no está soportado. WSL2 suele funcionar pero queda fuera de nuestra matriz de pruebas.
- **[Node.js](https://nodejs.org) 20 o superior** — verifica con `node -v`.
- **[tmux](https://github.com/tmux/tmux)** — cualquier versión 3.0+.

## Métodos de instalación

### npx (sin instalar)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

Descarga bluemux en la primera ejecución y lo cachea bajo `~/.npm/_npx/`. Ideal para probarlo o para ejecutarlo de forma puntual en una máquina remota. Cada ejecución usa la última versión publicada.

### Instalación global

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm y yarn funcionan igual (`pnpm add -g bluemux` / `yarn global add bluemux`). Arranca más rápido en ejecuciones posteriores porque no hay que resolver nada. Actualiza con `cd ~/bluemux && git pull && ./setup.sh`.

El binario también está disponible como `pmux` para abreviar.

### App nativa de macOS

Descarga el último `.dmg` desde [Releases](https://github.com/am-consultingai/bluemux/releases/latest) — se ofrecen builds para Apple Silicon e Intel. La autoactualización viene incluida.

La app empaqueta Node, tmux y el servidor de bluemux, y añade:

- Un icono en la barra de menús con el estado del servidor
- Notificaciones nativas (independientes de Web Push)
- Inicio automático al iniciar sesión (interruptor en **Configuración → General**)

### Ejecutar desde el código fuente

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

Para desarrollo (recarga en caliente):

```bash
pnpm dev
```

## Puerto y variables de entorno

bluemux escucha en el puerto **28022** (web + ssh, por humor). Cámbialo con `PORT`:

```bash
PORT=9000 bluemux
```

El registro se controla con `LOG_LEVEL` (por defecto `info`) y con `LOG_LEVELS` para ajustes por módulo:

```bash
LOG_LEVEL=debug bluemux
# solo depurar el módulo de hooks de Claude
LOG_LEVELS=hooks=debug bluemux
# varios módulos a la vez
LOG_LEVELS=hooks=debug,status=warn bluemux
```

Niveles disponibles: `trace` · `debug` · `info` · `warn` · `error` · `fatal`. Los módulos no listados en `LOG_LEVELS` usan `LOG_LEVEL`.

Consulta [Puertos y variables de entorno](/bluemux/es/docs/ports-env-vars/) para la lista completa.

## Arranque al inicio

{% call callout('tip', 'La opción más sencilla') %}
Si usas la app de macOS, activa **Configuración → General → Iniciar al iniciar sesión**. Sin scripts.
{% endcall %}

En Linux con systemd, y en WSL, basta con un comando. Necesita una instalación global, no `npx`. En una copia del repositorio, ejecuta antes `pnpm build` y usa `node bin/bluemux.js` en lugar de `bluemux`:

```bash
bluemux service install
```

A partir de ahí, bluemux arranca con el equipo y sigue en marcha después de cerrar sesión. `PORT` y `HOST` se guardan si están definidos al ejecutar el comando. Reiniciar o detener el servicio no cierra tus terminales.

En WSL, el comando también coloca un pequeño script, `bluemux-<distribución>.vbs`, en la carpeta Inicio de Windows. Ese script abre WSL en segundo plano cuando inicias sesión en Windows, porque WSL no arranca ni se mantiene abierto por sí solo.

| Comando | Qué hace |
|---|---|
| `bluemux service status` | Indica si el servicio está instalado y en marcha |
| `bluemux service uninstall` | Deshace la instalación; los terminales y los datos se conservan |
| `systemctl --user restart bluemux` | Reinicia bluemux |

Vuelve a ejecutar `bluemux service install` después de actualizar bluemux o de cambiar a otra versión de Node.js. El comando reinicia bluemux y conserva los valores guardados de `PORT` y `HOST`. Después de `wsl --shutdown`, abre el script de la carpeta Inicio o vuelve a iniciar sesión en Windows.

En macOS sin la app, envuelve `bluemux` con launchd.

## Actualizar

| Método | Comando |
|---|---|
| npx | automático (última versión en cada ejecución) |
| npm global | `cd ~/bluemux && git pull && ./setup.sh` |
| App de macOS | automático (la app se actualiza al arrancar) |
| Desde el código fuente | `git pull && pnpm install && pnpm start` |

## Desinstalar

```bash
bluemux service uninstall         # si arranca con el equipo
npm uninstall -g bluemux          # o pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # borra ajustes y datos de sesión
```

La app nativa se arrastra a la Papelera con normalidad. Consulta [Directorio de datos](/bluemux/es/docs/data-directory/) para saber exactamente qué se guarda en `~/.bluemux/`.
