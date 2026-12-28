---
title: Prompts de permissão
description: O bluemux avisa você em todos os dispositivos quando o Claude Code ou o Codex espera a sua permissão, para que nenhuma tarefa fique parada sem você notar.
eyebrow: Claude Code e Codex
permalink: /pt-BR/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

O Claude Code e o Codex param e esperam quando precisam da sua permissão, por exemplo para rodar um comando ou gravar um arquivo. O bluemux garante que você perceba.

## Como você é avisado

- A aba e o workspace dela mudam para **needs input** (âmbar), e o workspace mostra "1 precisa de você".
- Com as notificações ativadas, seus dispositivos recebem um push, mesmo com o navegador fechado. Tocar nele abre a aba que está esperando. Enquanto você estiver com o bluemux aberto na sua frente em qualquer dispositivo, nenhum push é enviado.

## Respondendo ao Claude

O Claude pergunta no terminal dele, então é lá que você responde: com as teclas de número, ou com as setas e <kbd>Enter</kbd>. No celular, use a barra de teclas abaixo do terminal.

Depois que você responde, o status volta sozinho para **busy**.

## Respondendo ao Codex

Em uma aba Codex, o prompt aparece na visualização de chat. Clique em uma opção para responder. Se não for possível ler as opções, mude a aba para **Terminal** e responda por lá.

{% call callout('tip', 'Aprove pelo celular') %}
Configure [Tailscale + PWA](/bluemux/pt-BR/docs/quickstart/) para receber o push e responder longe da mesa.
{% endcall %}

## Próximos passos

- **[Status da sessão](/bluemux/pt-BR/docs/session-status/)** — o que **needs input** significa e como é detectado.
- **[Notificações Web Push](/bluemux/pt-BR/docs/web-push/)** — ative os alertas em cada dispositivo.
- **[Suporte a navegadores](/bluemux/pt-BR/docs/browser-support/)** — requisitos de Web Push (especialmente iOS Safari 16.4+).
