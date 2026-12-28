---
title: Vista de sesión en directo
description: Claude corre en una pestaña de terminal con su estado en directo; las pestañas Codex añaden una vista de chat con mensajes, llamadas a herramientas y avisos presentados como eventos.
eyebrow: Claude Code y Codex
permalink: /es/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude y Codex corren ambos en tmux, en el servidor. Lo que ves de cada uno en el navegador es distinto.

## Claude

Claude corre en una pestaña de terminal normal, con su propia interfaz. bluemux añade lo que una terminal no puede mostrar: el [estado](/bluemux/es/docs/session-status/) en la pestaña y en el espacio de trabajo, y una notificación cuando Claude termina o te necesita.

Da igual si inicias Claude desde el menú de nueva pestaña o escribes `claude` en un shell.

## Pestañas Codex

Una pestaña Codex sustituye la terminal cruda por una vista de chat de la misma sesión:

| Tipo | Lo que muestra |
|---|---|
| **Mensaje del usuario** | Tu prompt como burbuja de chat. |
| **Mensaje del asistente** | La respuesta, renderizada como Markdown. |
| **Llamada a herramienta** | El nombre de la herramienta, los argumentos clave y la respuesta. |
| **Aviso de permisos** | Las opciones que ofrece Codex, para responder con un clic. |

Las entradas nuevas aparecen a medida que Codex las escribe. La vista se desplaza sola mientras estás abajo del todo y se queda quieta cuando subes; las entradas antiguas se cargan bajo demanda.

La terminal sigue ahí: en el escritorio está debajo del chat, y puedes cambiar la pestaña a **Terminal** en su menú de modo. Cambiar no reinicia nada.

{% call callout('tip', 'Saltar al input') %}
Pulsa <kbd>⌘I</kbd> para enfocar la barra de entrada de abajo. Para interrumpir a Codex, haz clic en el botón de detener de esa barra.
{% endcall %}

## Siguientes pasos

- **[Avisos de permisos](/bluemux/es/docs/permission-prompts/)** — cómo te avisa bluemux y dónde respondes.
- **[Estado de la sesión](/bluemux/es/docs/session-status/)** — de dónde viene el estado.
- **[Prompts rápidos y adjuntos](/bluemux/es/docs/quick-prompts-attachments/)** — qué puede hacer la barra de entrada.
