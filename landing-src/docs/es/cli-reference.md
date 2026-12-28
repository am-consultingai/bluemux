---
title: Referencia del CLI
description: Cada subcomando y flag de los binarios bluemux y pmux.
eyebrow: Referencia
permalink: /es/docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

`bluemux` viene con dos formas de usar el binario: como arrancador del servidor (`bluemux` / `bluemux start`) y como wrapper de la API HTTP (`bluemux <subcomando>`) que habla con un servidor en marcha. El alias corto `pmux` es idéntico.

## Dos roles, un binario

| Forma | Qué hace |
|---|---|
| `bluemux` | Arranca el servidor. Igual que `bluemux start`. |
| `bluemux <subcomando>` | Habla con la API HTTP del CLI de un servidor en marcha. |
| `pmux ...` | Alias para `bluemux ...`. |

El dispatcher en `bin/bluemux.js` separa el primer argumento: los subcomandos conocidos van a `bin/cli.js`, cualquier otra cosa (o sin argumento) lanza el servidor.

## Arrancar el servidor

```bash
bluemux              # por defecto
bluemux start        # lo mismo, explícito
PORT=9000 bluemux    # puerto personalizado
HOST=all bluemux     # enlazar en todas partes
```

Consulta [Puertos y variables de entorno](/bluemux/es/docs/ports-env-vars/) para la superficie env completa.

El servidor imprime sus URLs enlazadas, modo y estado de auth:

```
  ⚡ bluemux  v0.x.x
  ➜  Available on:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Mode:   production
  ➜  Auth:   configured
```

Si `28022` ya está en uso, el servidor termina con un error.

## Subcomandos

Todos los subcomandos excepto `service` requieren un servidor en marcha. Leen el puerto desde `~/.bluemux/port` y el token de auth desde `~/.bluemux/cli-token`, ambos escritos automáticamente al arrancar el servidor.

| Comando | Propósito |
|---|---|
| `bluemux workspaces` | Listar espacios de trabajo |
| `bluemux tab list [-w WS]` | Listar pestañas (opcionalmente acotadas a un espacio) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | Crear una nueva pestaña |
| `bluemux tab send -w WS TAB_ID CONTENT...` | Enviar entrada a una pestaña |
| `bluemux tab status -w WS TAB_ID` | Inspeccionar el estado de una pestaña |
| `bluemux tab result -w WS TAB_ID` | Capturar el contenido actual del panel de la pestaña |
| `bluemux tab close -w WS TAB_ID` | Cerrar una pestaña |
| `bluemux tab browser ...` | Manejar una pestaña `web-browser` (solo Electron) |
| `bluemux api-guide` | Imprimir la referencia HTTP API completa |
| `bluemux service install \| uninstall \| status` | [Arrancar bluemux con el equipo](/bluemux/es/docs/installation/#arranque-al-inicio) (Linux con systemd, WSL) |
| `bluemux help` | Mostrar uso |

La salida es JSON salvo que se indique. `--workspace` y `-w` son intercambiables.

### Tipos de panel para `tab create`

El flag `-t` / `--type` elige el tipo de panel. Valores válidos:

| Valor | Panel |
|---|---|
| `terminal` | Shell normal |
| `claude-code` | Pestaña de terminal con `claude` ya en marcha |
| `codex-cli` | Pestaña Codex |
| `agent-sessions` | Lista de sesiones recientes de Claude y Codex |
| `web-browser` | Navegador embebido (solo Electron) |
| `diff` | Panel de diff de Git |

Sin `-t`, obtienes una terminal normal.

### Subcomandos de `tab browser`

Solo funcionan cuando el tipo de panel de la pestaña es `web-browser`, y solo en la app Electron de macOS — el puente devuelve 503 en otro caso.

| Subcomando | Qué devuelve |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | URL actual + título de la página |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG. Con `-o` guarda en disco; sin él, devuelve base64. `--full` captura la página completa. |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | Entradas recientes de consola (buffer circular, 500 entradas) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | Entradas recientes de red; `--request ID` recupera un body |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | Evalúa una expresión JS y serializa el resultado |

## Ejemplos

```bash
# Encontrar tu espacio de trabajo
bluemux workspaces

# Iniciar Claude en una pestaña nueva del espacio ws-MMKl07
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# Enviar un prompt (TAB_ID viene de `tab list`)
bluemux tab send -w ws-MMKl07 tb-abc "Refactoriza src/lib/auth.ts para quitar el cookie path"

# Ver su estado
bluemux tab status -w ws-MMKl07 tb-abc

# Snapshot del panel
bluemux tab result -w ws-MMKl07 tb-abc

# Captura de página completa de una pestaña web-browser
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## Autenticación

Cada subcomando envía `x-pmux-token: $(cat ~/.bluemux/cli-token)` y se verifica del lado del servidor con `timingSafeEqual`. El archivo `~/.bluemux/cli-token` se genera en el primer arranque del servidor con `randomBytes(32)` y se almacena con modo `0600`.

Si necesitas manejar el CLI desde otro shell o un script que no puede ver `~/.bluemux/`, define las variables de entorno:

| Variable | Por defecto | Efecto |
|---|---|---|
| `PMUX_PORT` | contenido de `~/.bluemux/port` | Puerto al que habla el CLI |
| `PMUX_TOKEN` | contenido de `~/.bluemux/cli-token` | Bearer token enviado como `x-pmux-token` |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
El token CLI da acceso completo al servidor. Trátalo como una contraseña. No lo pegues en chat, no lo commitees, no lo expongas como variable de build. Rótalo borrando `~/.bluemux/cli-token` y reiniciando el servidor.
{% endcall %}

## update-notifier

`bluemux` consulta npm en cada arranque por una versión más nueva (vía `update-notifier`) e imprime un banner si existe una. Desactiva con `NO_UPDATE_NOTIFIER=1` o cualquiera de los [opt-outs estándar de `update-notifier`](https://github.com/yeoman/update-notifier#user-settings).

## API HTTP completa

`bluemux api-guide` imprime la referencia HTTP API completa para cada endpoint `/api/cli/*`, incluyendo cuerpos de petición y formas de respuesta — útil cuando quieres manejar bluemux directamente desde `curl` u otro runtime.

## Siguientes pasos

- **[Puertos y variables de entorno](/bluemux/es/docs/ports-env-vars/)** — `PMUX_PORT` / `PMUX_TOKEN` en la superficie env más amplia.
- **[Arquitectura](/bluemux/es/docs/architecture/)** — con qué está hablando realmente el CLI.
- **[Solución de problemas](/bluemux/es/docs/troubleshooting/)** — cuando el CLI dice "¿está corriendo el servidor?".
