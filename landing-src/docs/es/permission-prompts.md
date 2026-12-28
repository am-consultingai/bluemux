---
title: Avisos de permisos
description: bluemux te avisa en todos tus dispositivos cuando Claude Code o Codex espera tu permiso, para que ninguna tarea se quede parada sin que lo notes.
eyebrow: Claude Code y Codex
permalink: /es/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code y Codex se detienen y esperan cuando necesitan tu permiso, por ejemplo para ejecutar un comando o escribir un archivo. bluemux se asegura de que te enteres.

## Cómo te avisa

- La pestaña y su espacio de trabajo pasan a **necesita entrada** (ámbar), y el espacio muestra "1 te necesita".
- Con las notificaciones activadas, tus dispositivos reciben un push, incluso con el navegador cerrado. Al tocarlo se abre la pestaña que está esperando. Mientras tengas bluemux abierto delante de ti en cualquier dispositivo, no se envía ningún push.

## Responder a Claude

Claude pregunta en su terminal, así que respondes ahí: con las teclas numéricas, o con las flechas y <kbd>Enter</kbd>. En el móvil, usa la barra de teclas que hay debajo de la terminal.

Una vez que respondes, el estado vuelve solo a **ocupado**.

## Responder a Codex

En una pestaña Codex, el aviso aparece en la vista de chat. Haz clic en una opción para responder. Si las opciones no se pueden leer, cambia la pestaña a **Terminal** y responde ahí.

{% call callout('tip', 'Aprueba desde el móvil') %}
Configura [Tailscale + PWA](/bluemux/es/docs/quickstart/) para recibir el push y responder lejos del escritorio.
{% endcall %}

## Siguientes pasos

- **[Estado de la sesión](/bluemux/es/docs/session-status/)** — qué significa **necesita entrada** y cómo se detecta.
- **[Notificaciones Web Push](/bluemux/es/docs/web-push/)** — activa los avisos en cada dispositivo.
- **[Compatibilidad de navegadores](/bluemux/es/docs/browser-support/)** — requisitos de Web Push (especialmente iOS Safari 16.4+).
