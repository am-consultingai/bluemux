---
title: Estado de la sesión
description: Cómo sabe bluemux si Claude o Codex está trabajando, te espera o ha terminado.
eyebrow: Claude Code y Codex
permalink: /es/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

Cada pestaña con Claude, y cada pestaña Codex, te dice de un vistazo qué está haciendo, y su espacio de trabajo hace el recuento: "1 te necesita", "2 trabajando", "1 terminada". Esta página explica de dónde vienen esos estados.

## Los cuatro estados

| Estado | Indicador | Significado |
|---|---|---|
| **Inactivo** | ninguno en la pestaña, anillo gris en la barra lateral | Claude espera tu siguiente prompt. |
| **Ocupado** | spinner | Claude está procesando — leyendo, editando, ejecutando herramientas. |
| **Necesita entrada** | pulso ámbar | Un aviso de permisos o pregunta espera respuesta. |
| **Revisión** | pulso morado | Claude terminó y hay algo para que revises. |

Un quinto valor, **desconocido**, aparece brevemente en pestañas que estaban `ocupado` cuando se reinició el servidor. Se resuelve por sí solo en cuanto bluemux puede reverificar la sesión.

## De dónde vienen los estados

**Claude** escribe un pequeño archivo por cada sesión en marcha en `~/.claude/sessions/`, con su estado y la terminal en la que corre. bluemux lee esos archivos, así que da igual si iniciaste Claude desde bluemux o escribiste `claude` tú mismo. Las versiones anteriores de Claude que no indican ahí su estado se siguen mediante hooks, que solo tiene el Claude iniciado desde bluemux.

**Codex** informa mediante hooks que bluemux añade al iniciarlo.

"Revisión" significa que Claude o Codex ha respondido de verdad. Si pulsas <kbd>Esc</kbd>, o ejecutas un comando que no tiene respuesta, la pestaña vuelve a inactivo sin notificación.

Una comprobación más lenta, cada 30–60 segundos, corrige los cambios que se hayan perdido y detecta las sesiones cuyo proceso se mató.

## Tras un reinicio del servidor

Una sesión que terminó mientras bluemux estaba caído aparece como **revisión**. Nada de lo que ocurrió entretanto envía un push; solo se te avisa de eventos *nuevos*.

## Dónde aparece el estado

- Espacio de trabajo en la barra lateral, con palabras; resaltado en ámbar mientras algo te necesita, salvo que sea el que tienes abierto
- Punto en cada pestaña
- Conteos del icono de campana y la hoja de notificaciones
- Título de la pestaña del navegador (cuenta los elementos que reclaman atención)
- Web Push y notificaciones de escritorio para `necesita-entrada` y `lista-para-revisión`

## Siguientes pasos

- **[Avisos de permisos](/bluemux/es/docs/permission-prompts/)** — qué hacer cuando una sesión te necesita.
- **[Vista de sesión en directo](/bluemux/es/docs/live-session-view/)** — cómo aparecen Claude y Codex en una pestaña.
- **[Primera sesión](/bluemux/es/docs/first-session/)** — el recorrido por el panel, en contexto.
