---
title: Primera sesión
description: Un recorrido guiado por el panel — desde un espacio de trabajo vacío hasta tu primera sesión de Claude, en marcha y monitorizada.
eyebrow: Primeros pasos
permalink: /es/docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux ya está en marcha (si no, consulta [Inicio rápido](/bluemux/es/docs/quickstart/)). Esta página explica qué hace realmente la UI para que los primeros minutos sean menos abstractos.

## El panel

Cuando abres `http://localhost:28022` aterrizas en un **espacio de trabajo**. Piensa en un espacio de trabajo como una carpeta con pestañas relacionadas — una para el proyecto en el que estás programando con Claude, otra para la documentación que escribes, otra para tareas puntuales en el shell.

La disposición:

- **Barra lateral izquierda** — espacios de trabajo y sesiones, insignias de estado de Claude, widget de límites de uso, notas, estadísticas.
- **Área principal** — paneles dentro del espacio actual; cada panel puede tener varias pestañas.
- **Barra superior** — nombre del espacio, controles de división, configuración.

Alterna la barra lateral en cualquier momento con <kbd>⌘B</kbd>. Cambia el modo Espacio/Sesiones en la barra lateral con <kbd>⌘⇧B</kbd>.

## Crear un espacio de trabajo

El primer arranque te crea un espacio por defecto. Para añadir otro:

1. Haz clic en **+ Workspace** en la barra lateral, o pulsa <kbd>⌘N</kbd>.
2. Elige una carpeta. Las carpetas que coinciden aparecen mientras escribes; <kbd>Tab</kbd> completa el nombre como en una terminal, y las carpetas que ya has usado están arriba.
3. **Abrir Claude** (<kbd>Enter</kbd>) inicia Claude ahí; **Abrir terminal** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>) abre un shell normal.

Puedes reordenar y renombrar espacios después arrastrándolos en la barra lateral.

## Abre tu primera pestaña

El espacio de trabajo se abre con esa única pestaña. Añade más con <kbd>⌘T</kbd> o el botón **+** de la barra de pestañas.

Elige qué debe ejecutar:

- **Terminal** — un shell vacío. Perfecto para `vim`, `docker`, scripts.
- **Claude** — una terminal con `claude` ya en marcha.

{% call callout('tip', 'También puedes escribir claude') %}
Si ejecutas `claude` tú mismo en una pestaña Terminal, bluemux lo nota y muestra su estado igual.
{% endcall %}

## Lee el estado de la sesión

Mira tu espacio de trabajo en la **barra lateral**. Indica cuántas sesiones te necesitan, están trabajando o han terminado. Cada pestaña muestra uno de estos estados:

| Estado | Significado |
|---|---|
| **Inactivo** (sin punto; un anillo gris en la barra lateral) | Claude espera tu siguiente entrada. |
| **Ocupado** (spinner) | Claude está trabajando — leyendo archivos, ejecutando herramientas. |
| **Necesita entrada** (ámbar) | Claude llegó a un aviso de permisos o hizo una pregunta. |
| **Revisión** (morado) | Trabajo terminado, Claude se detuvo; hay algo que revisar. |

Las transiciones son casi instantáneas. Consulta [Estado de la sesión](/bluemux/es/docs/session-status/) para ver cómo se detecta.

## Responder a un aviso de permisos

Cuando Claude pide ejecutar una herramienta o editar un archivo, la pestaña y su espacio de trabajo se ponen en ámbar. Si has activado las notificaciones y bluemux no está abierto en ninguna pantalla, te avisa el móvil. Responde en la terminal de Claude con las teclas numéricas. Más información en [Avisos de permisos](/bluemux/es/docs/permission-prompts/).

## Dividir y cambiar

Una vez tengas una pestaña en marcha, prueba:

- <kbd>⌘D</kbd> — divide el panel actual hacia la derecha
- <kbd>⌘⇧D</kbd> — divide hacia abajo
- <kbd>⌘⌥←/→/↑/↓</kbd> — mueve el foco entre divisiones
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — pestaña anterior/siguiente

Lista completa en la página [Atajos de teclado](/bluemux/es/docs/keyboard-shortcuts/).

## Guardar y restaurar

Cierra el navegador. Tus pestañas no se pierden — tmux las mantiene abiertas en el servidor. Refresca dentro de una hora (o de una semana) y bluemux restaurará exactamente la misma disposición, incluyendo las proporciones de las divisiones y los directorios de trabajo.

Incluso un reinicio del servidor es recuperable: al volver a arrancar, bluemux lee la disposición guardada en `~/.bluemux/workspaces.json`, vuelve a lanzar los shells en los directorios correctos y te pregunta cuáles de las conversaciones de Claude abiertas quieres restaurar.

## Acceder desde el móvil

Ejecuta:

```bash
tailscale serve --bg 28022
```

En el móvil, abre `https://<machine>.<tailnet>.ts.net`, toca **Compartir → Añadir a pantalla de inicio** y concede el permiso de notificaciones. Ya recibirás avisos push para los estados **necesita entrada** y **revisión** incluso con la pestaña cerrada.

Recorrido completo: [Configuración de PWA](/bluemux/es/docs/pwa-setup/) · [Web Push](/bluemux/es/docs/web-push/) · [Tailscale](/bluemux/es/docs/tailscale/).

## Siguientes pasos

- **[Atajos de teclado](/bluemux/es/docs/keyboard-shortcuts/)** — todos los atajos en una tabla.
- **[Compatibilidad de navegadores](/bluemux/es/docs/browser-support/)** — matriz de compatibilidad, sobre todo iOS Safari 16.4+.
- Explora la barra lateral: **Notas** (<kbd>⌘⇧E</kbd>) para el informe diario de IA, **Estadísticas** (<kbd>⌘⇧U</kbd>) para el análisis de uso.
