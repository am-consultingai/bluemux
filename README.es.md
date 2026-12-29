# bluemux

**Claude Code y Codex, muchas tareas a la vez. Más rápido.**

Todas tus sesiones en una sola pantalla. Sin interrupciones, incluso desde el móvil.

Español | <a href="README.md">English</a> | <a href="README.ko.md">한국어</a> | <a href="README.ja.md">日本語</a> | <a href="README.zh-CN.md">简体中文</a> | <a href="README.zh-TW.md">繁體中文</a> | <a href="README.de.md">Deutsch</a> | <a href="README.fr.md">Français</a> | <a href="README.ru.md">Русский</a> | <a href="README.pt-BR.md">Português (Brasil)</a> | <a href="README.tr.md">Türkçe</a>

![bluemux](docs/images/screenshot.png)

![bluemux mobile](docs/images/screenshot-mobile.png)

## Instalación

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux
~/bluemux/setup.sh
```

Abre [http://localhost:28022](http://localhost:28022) en tu navegador. Listo.

> Para Linux, macOS y Windows con WSL 2. El script revisa primero tu equipo e indica qué falta. Si Node.js falta o es antiguo, bluemux usa su propia copia. bluemux no está en npm: no instales ningún paquete con ese nombre.

Lo que bluemux añade a purplemux está en el [README en inglés](README.md#what-bluemux-adds-to-purplemux).

## Por qué bluemux

- **Panel multisesión** — Consulta de un vistazo el estado «trabajando / requiere entrada» de todas tus sesiones de Claude Code y Codex
- **Monitor de límites** — Saldo de 5 horas / 7 días y cuenta atrás para el reinicio
- **Notificaciones push** — Avisos de escritorio y móvil cuando una tarea termina o requiere entrada
- **Móvil y multi-dispositivo** — Accede a la misma sesión desde el teléfono, la tablet u otro escritorio
- **Funciona con el Claude que ya usas** — Escribe `claude` en cualquier pestaña de terminal y bluemux muestra su estado y te avisa

Además

- **Sesiones sin interrupciones** — Basado en tmux. Cierra el navegador y todo queda intacto. Al reconectarte, tus pestañas, paneles y directorios están exactamente donde los dejaste
- **Autoalojado y de código abierto** — El código y los datos de sesión nunca salen de tu máquina. Sin servidores externos
- **Acceso remoto cifrado** — HTTPS desde cualquier lugar vía Tailscale

## Diferencias con el Remote Control oficial

> El Remote Control oficial se centra en el control remoto de una única sesión. Usa bluemux cuando necesites gestión multisesión, notificaciones push y persistencia de sesiones.

## Características

### Terminal

- **Paneles divididos** — División horizontal / vertical libre, redimensionables con arrastrar
- **Gestión de pestañas** — Múltiples pestañas, reordenación por arrastre, títulos automáticos basados en el nombre del proceso
- **Atajos de teclado** — División, cambio de pestaña, movimiento de foco
- **Temas de terminal** — Modo oscuro / claro y varios esquemas de color
- **Workspaces y grupos** — Guarda y restaura diseños de paneles, pestañas y directorios de trabajo por workspace. Organiza los workspaces en grupos con arrastrar y soltar
- **Flujo de trabajo Git** — Side-by-side / Line-by-line con resaltado de sintaxis, expansión de hunks en línea y una pestaña de historial paginada. Fetch / pull / push desde el panel con indicadores ahead/behind — si la sincronización falla (dirty worktree, conflictos), Ask Claude o Codex con un clic
- **Panel de navegador web** — Navegador integrado junto al terminal para comprobar la salida de desarrollo (Electron). Contrólalo desde la CLI `bluemux` y cambia el viewport con un emulador de dispositivo integrado
- **Agentes** — Inicia Claude, Codex o una lista de sesiones combinada desde el menú de nueva pestaña

### Integración con Claude Code y Codex

- **Estado en tiempo real** — Indicadores de trabajando / requiere entrada y cambio entre sesiones
- **Claude en pestañas de terminal** — Con su propia interfaz y su estado en pestañas y workspaces, lo inicies como lo inicies
- **Pestañas Codex** — Una vista de chat con mensajes, llamadas a herramientas y solicitudes de permisos, sobre el mismo terminal
- **Lista de sesiones** — Explora y reanuda sesiones recientes de Claude y Codex desde una vista combinada
- **Reanudación en un clic** — Retoma una sesión pausada de Claude o Codex directamente desde el navegador
- **Restauración tras un reinicio** — Pregunta cuáles de las conversaciones de Claude abiertas quieres restaurar, todas o algunas
- **Barra de entrada para Codex** — Prompts rápidos, adjuntos e historial de mensajes
- **Estadísticas de uso** — Tokens de Claude + Codex, coste, desglose por proyecto e informes diarios de IA
- **Rate limits** — Saldo de 5 horas / 7 días y cuenta atrás para el reinicio en proveedores compatibles

### Móvil y accesibilidad

- **Interfaz responsive** — El terminal completo en móviles y tablets
- **PWA** — Añádelo a la pantalla de inicio para sentirlo como una app nativa
- **Web Push** — Recibe notificaciones aunque hayas cerrado la pestaña
- **Sincronización multi-dispositivo** — Los cambios en el workspace se reflejan en tiempo real
- **Tailscale** — Acceso HTTPS desde el exterior mediante un túnel cifrado con WireGuard
- **Autenticación por contraseña** — Hashing scrypt, seguro incluso al exponerlo al exterior
- **Multilingüe** — 11 idiomas, entre ellos 한국어, English, 日本語, 中文

## Plataformas soportadas

| Plataforma | Estado | Notas |
|---|---|---|
| macOS (Apple Silicon / Intel) | ✅ | |
| Linux | ✅ | |
| Windows | ✅ | En WSL 2, con entrada en el menú Inicio |

## Detalles de instalación

### Requisitos

- Linux, macOS 13+ o Windows 10 / 11 con WSL 2
- [tmux](https://github.com/tmux/tmux)

Requerido para Claude. Instala Claude Code e inicia sesión antes de usarlo:

```bash
curl -fsSL https://claude.ai/install.sh | bash
# o con el canal latest de Homebrew
brew install --cask claude-code@latest
```

Opcional para pestañas de Codex. Instala Codex CLI e inicia sesión antes de abrir una pestaña de Codex:

```bash
npm i -g @openai/codex
# o
brew install --cask codex
```

### Ejemplos de CLI

```bash
bluemux tab create -w WS -t codex-cli -n "fix auth"
bluemux tab create -w WS -t agent-sessions
```

### Desde el código fuente

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
./setup.sh --not-install
```

Modo desarrollo:

```bash
pnpm dev
```

#### Nivel de log

Ajusta el nivel global con `LOG_LEVEL` (por defecto `info`).

```bash
LOG_LEVEL=debug pnpm dev
```

Para activar módulos concretos, lista pares `módulo=nivel` separados por comas en `LOG_LEVELS`. Niveles disponibles: `trace` / `debug` / `info` / `warn` / `error` / `fatal`.

```bash
# Rastrea sólo los hooks de Claude Code en debug
LOG_LEVELS=hooks=debug pnpm dev

# Varios módulos a la vez
LOG_LEVELS=hooks=debug,status=warn pnpm dev
```

Los módulos no listados en `LOG_LEVELS` usan el valor de `LOG_LEVEL`.

## Acceso externo (Tailscale Serve)

```bash
tailscale serve --bg 28022
```

Accede en `https://<machine>.<tailnet>.ts.net`. Para desactivarlo:

```bash
tailscale serve --bg off 28022
```

## Seguridad

### Contraseña

Define una contraseña en el primer acceso. Se guarda con hashing scrypt en `~/.bluemux/config.json`.

Para reiniciarla, elimina `~/.bluemux/config.json` y reinicia: la pantalla de onboarding volverá a aparecer.

### HTTPS

Por defecto usa HTTP. Aplica siempre HTTPS al exponer la aplicación al exterior:

- **Tailscale Serve** — Cifrado WireGuard con certificados automáticos
- **Nginx / Caddy** — Debe reenviar las cabeceras de upgrade de WebSocket (`Upgrade`, `Connection`)

### Directorio de datos (`~/.bluemux/`)

| Archivo | Descripción |
|---|---|
| `config.json` | Credenciales (hash) y ajustes de la app |
| `workspaces.json` | Diseños de workspace, pestañas y directorios |
| `vapid-keys.json` | Claves VAPID de Web Push (autogeneradas) |
| `push-subscriptions.json` | Datos de suscripción push |
| `hooks/` | Hooks definidos por el usuario |

## Arquitectura

```
┌─────────────────────────────────────────────────────────────┐
│  Browser                                                    │
│  ┌───────────┐ ┌───────────┐ ┌──────────┐ ┌─────────────┐   │
│  │  xterm.js │ │ Chat view │ │ Status   │ │ Multi-device│   │
│  │  Terminal │ │ (Codex)   │ │          │ │ Sync        │   │
│  └─────┬─────┘ └─────┬─────┘ └────┬─────┘ └──────┬──────┘   │
└────────┼─────────────┼────────────┼──────────────┼──────────┘
         │ws           │ws          │ws            │ws
         │/terminal    │/timeline   │/status       │/sync
         ▼             ▼            ▼              ▼
┌─────────────────────────────────────────────────────────────┐
│  Node.js Server (:28022)                                     │
│  ┌──────────┐  ┌───────────────┐  ┌─────────────────────┐   │
│  │ node-pty │  │ JSONL Watcher │  │ Status Manager      │   │
│  │ PTY↔WS   │  │ File watch →  │  │ Session files +     │   │
│  │ Binary   │  │ Parse → Send  │  │ hooks               │   │
│  └────┬─────┘  └───────┬───────┘  └──────────┬──────────┘   │
└───────┼────────────────┼─────────────────────┼──────────────┘
        ▼                ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│  System                                                     │
│  tmux (purple socket)         Agent CLIs                    │
│  ┌────────┐ ┌────────┐       ┌────────────────────────────┐ │
│  │Session1│ │Session2│  ...  │ Claude Code                │ │
│  │ (shell)│ │ (shell)│       │   ~/.claude/projects/*.jsonl │ │
│  └────────┘ └────────┘       │ Codex                      │ │
│                              │   ~/.codex/sessions/*.jsonl │ │
│                              └────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

**E/S del terminal** — xterm.js se conecta a node-pty mediante WebSocket y node-pty se acopla a las sesiones de tmux. Un protocolo binario gestiona stdin/stdout/resize con control de backpressure.

**Detección de estado** — Para Claude, bluemux lee los archivos de sesión que Claude Code escribe en `~/.claude/sessions/`, así que también ve un `claude` que hayas escrito tú. Las versiones anteriores y Codex informan mediante hooks. Una comprobación cada 30–60 segundos corrige los cambios que se hayan perdido.

**Vista de chat de Codex** — Observa los logs JSONL de sesiones bajo `~/.codex/sessions/`, parsea las nuevas líneas al cambiar el archivo y envía entradas estructuradas al navegador.

**Aislamiento tmux** — Usa un socket `bluemux` dedicado, totalmente separado de tu tmux actual. Sin tecla prefix ni barra de estado.

**Recuperación automática** — Tras un reinicio del equipo, pregunta cuáles de las conversaciones de Claude abiertas quieres restaurar y las continúa con `claude --resume {sessionId}`. Las sesiones de Codex pueden reanudarse desde la lista de sesiones o con `codex resume {sessionId}`.

## License

[MIT](LICENSE)
