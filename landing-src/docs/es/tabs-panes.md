---
title: Pestañas y paneles
description: Cómo funcionan las pestañas dentro de un espacio de trabajo, cómo dividir paneles y los atajos para mover el foco entre ellos.
eyebrow: Espacios de trabajo y terminal
permalink: /es/docs/tabs-panes/index.html
---
{% from "docs/callouts.njk" import callout %}

Un espacio de trabajo se divide en **paneles**, y cada panel contiene una pila de **pestañas**. Las divisiones te dan vistas paralelas; las pestañas permiten que un mismo panel aloje varios shells sin robar espacio en pantalla.

## Pestañas

Cada pestaña es un shell real anclado a una sesión de tmux. El título de la pestaña proviene del proceso en primer plano — escribe `vim` y la pestaña se renombra; sal y vuelve al nombre del directorio.

| Acción | macOS | Linux / Windows |
|---|---|---|
| Nueva pestaña | <kbd>⌘T</kbd> | <kbd>Ctrl+T</kbd> |
| Cerrar pestaña | <kbd>⌘W</kbd> | <kbd>Ctrl+W</kbd> |
| Pestaña anterior | <kbd>⌘⇧[</kbd> | <kbd>Ctrl+Shift+[</kbd> |
| Pestaña siguiente | <kbd>⌘⇧]</kbd> | <kbd>Ctrl+Shift+]</kbd> |
| Ir a pestaña 1–9 | <kbd>⌃1</kbd> – <kbd>⌃9</kbd> | <kbd>Alt+1</kbd> – <kbd>Alt+9</kbd> |

Arrastra una pestaña dentro de la barra de pestañas para reordenarla. El botón **+** al final de la barra abre el mismo menú de nueva pestaña que <kbd>⌘T</kbd>.

{% call callout('tip', 'No solo terminales') %}
El menú de nueva pestaña te deja elegir **Claude**, **Codex**, **Lista de sesiones**, **Terminal** o **Web Browser**. Todas son pestañas — puedes mezclarlas en el mismo panel y alternar entre ellas con los atajos de arriba.
{% endcall %}

## Renombrar una pestaña y su Claude

Haz doble clic en una pestaña para renombrarla. Si Claude se está ejecutando en ella, su sesión recibe el mismo nombre, y con él la encuentras en la lista de sesiones y en `claude --resume`. A la inversa, `/rename` en Claude renombra la pestaña.

- bluemux solo escribe el comando en Claude cuando Claude está inactivo, su línea de entrada está vacía y llevas unos segundos sin pulsar ninguna tecla. Hasta entonces espera; lo que estés escribiendo no se toca.
- Los nombres que Claude inventa por su cuenta no renombran la pestaña.
- Un nombre que vino de Claude desaparece cuando inicias otra conversación en la pestaña. El que tú le diste a la pestaña se queda.
- Si dos sesiones en ejecución tienen el mismo nombre, Claude añade algo al de la segunda. La pestaña conserva tu nombre.

Puedes desactivarlo en **Configuración → Agente → Un mismo nombre para el espacio de trabajo, la pestaña y Claude**.

Al renombrar un espacio de trabajo, su pestaña o la sesión de Claude que contiene (/rename), cambian los tres. Un espacio con varias pestañas conserva su propio nombre.

**Iniciar Claude con Remote Control**: Permite continuar las sesiones que inicia bluemux en la app de Claude y en claude.ai, con tu cuenta de Claude.

## Dividir paneles

Las pestañas comparten espacio de pantalla. Para ver dos cosas a la vez, divide el panel.

| Acción | macOS | Linux / Windows |
|---|---|---|
| Dividir a la derecha | <kbd>⌘D</kbd> | <kbd>Ctrl+D</kbd> |
| Dividir abajo | <kbd>⌘⇧D</kbd> | <kbd>Ctrl+Shift+D</kbd> |

Una nueva división hereda el directorio por defecto del espacio y empieza con una pestaña de terminal vacía. Cada panel tiene su propia barra de pestañas, así que el panel de la derecha puede alojar el visor de diff mientras el de la izquierda ejecuta `claude`.

## Mover el foco entre paneles

Usa los atajos direccionales — recorren el árbol de divisiones, así que <kbd>⌘⌥→</kbd> desde un panel anidado profundamente sigue aterrizando en el visualmente adyacente.

| Acción | macOS | Linux / Windows |
|---|---|---|
| Foco a la izquierda | <kbd>⌘⌥←</kbd> | <kbd>Ctrl+Alt+←</kbd> |
| Foco a la derecha | <kbd>⌘⌥→</kbd> | <kbd>Ctrl+Alt+→</kbd> |
| Foco arriba | <kbd>⌘⌥↑</kbd> | <kbd>Ctrl+Alt+↑</kbd> |
| Foco abajo | <kbd>⌘⌥↓</kbd> | <kbd>Ctrl+Alt+↓</kbd> |

## Redimensionar y equilibrar

Arrastra el separador entre paneles para ajustar finamente, o usa el teclado.

| Acción | macOS | Linux / Windows |
|---|---|---|
| Redimensionar izquierda | <kbd>⌘⌃⇧←</kbd> | <kbd>Ctrl+Alt+Shift+←</kbd> |
| Redimensionar derecha | <kbd>⌘⌃⇧→</kbd> | <kbd>Ctrl+Alt+Shift+→</kbd> |
| Redimensionar arriba | <kbd>⌘⌃⇧↑</kbd> | <kbd>Ctrl+Alt+Shift+↑</kbd> |
| Redimensionar abajo | <kbd>⌘⌃⇧↓</kbd> | <kbd>Ctrl+Alt+Shift+↓</kbd> |
| Igualar divisiones | <kbd>⌘⌥=</kbd> | <kbd>Ctrl+Alt+=</kbd> |

Igualar es la forma más rápida de reiniciar una disposición que se ha desplazado a extremos inutilizables.

## Limpiar la pantalla

<kbd>⌘K</kbd> limpia la terminal del panel actual, igual que la mayoría de terminales nativos. El proceso del shell sigue corriendo; solo se borra el buffer visible.

| Acción | macOS | Linux / Windows |
|---|---|---|
| Limpiar pantalla | <kbd>⌘K</kbd> | <kbd>Ctrl+K</kbd> |

## Pegar

<kbd>Ctrl+V</kbd> pega texto en Linux y Windows. Si el portapapeles no contiene texto, por ejemplo solo una imagen, la tecla llega al programa, de modo que Claude Code puede leer la imagen por sí mismo. En vim, usa <kbd>Ctrl+Q</kbd> para iniciar una selección en bloque.

## Las pestañas sobreviven a todo

Cerrar una pestaña mata su sesión de tmux. Cerrar el *navegador*, refrescar o perder la red, no — todas las pestañas siguen corriendo en el servidor. Vuelve a abrir y los mismos paneles, divisiones y pestañas regresan.

Para la historia de recuperación tras un reinicio del servidor, consulta [Guardar y restaurar disposiciones](/bluemux/es/docs/save-restore/).

## Siguientes pasos

- **[Guardar y restaurar disposiciones](/bluemux/es/docs/save-restore/)** — cómo se mantiene esta disposición.
- **[Atajos de teclado](/bluemux/es/docs/keyboard-shortcuts/)** — todos los atajos en una sola tabla.
- **[Panel de flujo de Git](/bluemux/es/docs/git-workflow/)** — un tipo de pestaña útil para colocar en una división.
