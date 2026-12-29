---
title: Seguridad y autenticación
description: Cómo bluemux protege tu panel — contraseña hasheada con scrypt, datos solo locales y HTTPS para acceso externo.
eyebrow: Móvil y remoto
permalink: /es/docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux es self-hosted y se queda en tu máquina. No hay servidores externos, ni telemetría, ni cuenta en la nube. Lo siguiente describe las pocas piezas que realmente protegen tu panel.

## Configurar la contraseña

La primera vez que abres bluemux en `localhost`, la pantalla de onboarding te deja elegir entre una contraseña y [ninguna contraseña en este equipo](#sin-contraseña-en-este-equipo). En otras direcciones siempre pide una contraseña. Cuando la hayas elegido:

- La contraseña se hashea con **scrypt** (sal aleatoria de 16 bytes, clave derivada de 64 bytes).
- El hash se escribe en `~/.bluemux/config.json` como `scrypt:{salt}:{hash}` — el texto plano nunca se guarda.
- Se genera un `authSecret` separado (hex aleatorio) y se almacena junto al hash. bluemux lo usa para firmar la cookie de sesión emitida tras login.

Las visitas siguientes muestran una pantalla de login que verifica la contraseña con `crypto.timingSafeEqual` contra el hash almacenado.

{% call callout('note', 'Longitud de contraseña') %}
El mínimo es corto (4 caracteres) para que las configuraciones solo-localhost no sean molestas. Si expones bluemux a un tailnet — o a cualquier otro lugar — elige algo más fuerte. Los logins fallidos están limitados a 16 intentos por 15 minutos por proceso.
{% endcall %}

## Sin contraseña en este equipo

Si solo usas bluemux en el equipo donde se ejecuta, puedes prescindir de la contraseña: elige **Solo en este equipo, sin contraseña** en el primer arranque, o activa más tarde **Configuración → Autenticación → Sin contraseña en este equipo**. Las páginas abiertas en `localhost` o `127.0.0.1` inician sesión solas a partir de entonces.

- **Cualquiera que pueda usar este equipo** puede abrir bluemux y sus terminales, incluidos otros usuarios que tengan una sesión abierta en él.
- **Los demás dispositivos** siguen necesitando una contraseña. Si no has definido ninguna, no pueden entrar, y bluemux no se puede abrir a la red hasta que lo hagas. Si ya tienes una contraseña, se conserva y solo se pide en otras direcciones.

{% call callout('warning', 'No con un túnel ni un reverse proxy') %}
Las peticiones que llegan por un túnel o un proxy en el mismo equipo parecen tuyas. bluemux reconoce la mayoría por las cabeceras que añaden y pide la contraseña, pero un túnel o proxy que no añada ninguna y pase `localhost` como dirección dejaría entrar a cualquiera.
{% endcall %}

¿Te has quedado fuera, por ejemplo porque no tienes acceso a `localhost`? Inicia bluemux una vez con `INIT_PASSWORD=<una contraseña>` en el entorno. Acepta esa contraseña hasta el siguiente arranque, así que puedes definir una en la configuración. Si entras desde otro dispositivo, añade `HOST=tailscale` o `HOST=lan`.

## Resetear la contraseña

¿Se te olvidó? Solo necesitas acceso por shell al host:

```bash
rm ~/.bluemux/config.json
```

Reinicia bluemux (`pnpm start`, `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh`, o como lo hayas lanzado) y la pantalla de onboarding reaparece para que elijas una nueva contraseña.

Esto borra otros ajustes guardados en el mismo archivo (tema, locale, tamaño de fuente, interruptor de notificaciones, etc.). Tus espacios de trabajo y pestañas viven en `workspaces.json` y el directorio `workspaces/`, así que las disposiciones no se ven afectadas.

## Peticiones desde otros sitios

Tu navegador también envía la cookie de sesión cuando una página en otro puerto del mismo ordenador llama a bluemux. Por eso bluemux comprueba de dónde viene cada petición: los WebSockets y todo lo que cambia algo solo se aceptan desde las propias páginas de bluemux. El CLI y los hooks usan un token en su lugar.

Otros sitios tampoco pueden mostrar bluemux dentro de sus propias páginas (en un frame).

Si un reverse proxy pasa el host sin el puerto, como hace `$host` en nginx, solo se comparan los nombres, y otros servicios con el mismo nombre pueden colarse. Usa `$http_host`.

Hasta que se complete la configuración inicial, esta solo funciona si abres bluemux en `localhost`, una dirección IP o un nombre `.ts.net`. En un servidor iniciado con `INIT_PASSWORD`, funciona en cualquier dirección, después de iniciar sesión con esa contraseña.

## Archivos abiertos desde la terminal

No se puede confiar en lo que muestra una terminal, así que <kbd>Ctrl</kbd> + clic solo abre una lista fija de tipos de archivo; todo lo que podría ejecutarse solo se muestra en su carpeta. Las páginas web (`html`) están en la lista, y sus scripts se ejecutan en tu navegador como los de cualquier página que hayas descargado. Consulta [Integración con el editor](/bluemux/es/docs/editor-integration/).

## HTTPS para acceso externo

El bind por defecto es `localhost`, sirviendo HTTP plano. Está bien en la misma máquina — pero en el momento que llegas a bluemux desde otro dispositivo, deberías estar sobre HTTPS.

- **Tailscale Serve** es la ruta recomendada: cifrado WireGuard más certificados Let's Encrypt automáticos. Consulta [Acceso por Tailscale](/bluemux/es/docs/tailscale/).
- **Reverse proxy** (Nginx, Caddy, etc.) también funciona, mientras reenvíes las cabeceras WebSocket `Upgrade` y `Connection` y el `Host` original.

iOS Safari requiere además HTTPS para la instalación de PWA y el registro de Web Push. Consulta [Configuración de PWA](/bluemux/es/docs/pwa-setup/) y [Web Push](/bluemux/es/docs/web-push/).

## Qué vive en `~/.bluemux/`

Todo es local. Los permisos en archivos sensibles son `0600`.

| Archivo | Qué guarda |
|---|---|
| `config.json` | hash scrypt de la contraseña, secreto de sesión, preferencias de la app |
| `workspaces.json` + `workspaces/` | lista de espacios y disposiciones de paneles/pestañas por espacio |
| `vapid-keys.json` | keypair VAPID de Web Push (auto-generado) |
| `push-subscriptions.json` | suscripciones push por dispositivo |
| `cli-token` | token compartido para que hooks/CLI hablen con el servidor local |
| `pmux.lock` | lock de instancia única (`pid`, `port`, `startedAt`, `procId`) |
| `logs/` | archivos de log rotantes de pino |

Para el inventario completo y la tabla de reseteo, consulta el listado fuente en [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md).

## Sin telemetría

bluemux no hace peticiones salientes por su cuenta. Las únicas llamadas de red que inicia son:

- Notificaciones Web Push a las que te suscribiste, enviadas a través de los servicios push del SO.
- Lo que haga el propio CLI de Claude — eso es entre tú y Anthropic, no bluemux.

Tu código y datos de sesión nunca salen de la máquina.

## Siguientes pasos

- **[Acceso por Tailscale](/bluemux/es/docs/tailscale/)** — la ruta segura a HTTPS externo.
- **[Configuración de PWA](/bluemux/es/docs/pwa-setup/)** — una vez resuelta la auth, instálalo en la pantalla de inicio.
- **[Notificaciones Web Push](/bluemux/es/docs/web-push/)** — alertas en segundo plano.
