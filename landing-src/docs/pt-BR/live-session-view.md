---
title: Visualização de sessão ao vivo
description: O Claude roda em uma aba de terminal com status ao vivo; as abas Codex acrescentam uma visualização de chat, com mensagens, chamadas de ferramenta e prompts dispostos como eventos.
eyebrow: Claude Code e Codex
permalink: /pt-BR/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

O Claude e o Codex rodam no tmux, no servidor. O que você vê de cada um no navegador é diferente.

## Claude

O Claude roda em uma aba de terminal normal, com a própria interface. O bluemux acrescenta o que um terminal não consegue mostrar: o [status](/bluemux/pt-BR/docs/session-status/) na aba e no workspace, e uma notificação quando o Claude termina ou precisa de você.

Tanto faz iniciar o Claude pelo menu de nova aba ou digitar `claude` em um shell.

## Abas Codex

Uma aba Codex substitui o terminal cru por uma visualização de chat da mesma sessão:

| Tipo | O que mostra |
|---|---|
| **Mensagem do usuário** | Seu prompt como balão de chat. |
| **Mensagem do assistente** | A resposta, renderizada como Markdown. |
| **Chamada de ferramenta** | O nome da ferramenta, argumentos-chave e a resposta. |
| **Prompt de permissão** | As opções que o Codex oferece, para responder com um clique. |

Novas entradas aparecem conforme o Codex as grava. A visualização acompanha a rolagem enquanto você está no final e fica parada quando você rola para cima; entradas mais antigas carregam sob demanda.

O terminal continua lá: no desktop ele fica abaixo do chat, e você pode mudar a aba para **Terminal** no menu de modo dela. Trocar não reinicia nada.

{% call callout('tip', 'Pule para o input') %}
Pressione <kbd>⌘I</kbd> para focar a barra de input no final. Para interromper o Codex, clique no botão de parar que fica nela.
{% endcall %}

## Próximos passos

- **[Prompts de permissão](/bluemux/pt-BR/docs/permission-prompts/)** — como você é avisado e onde responde.
- **[Status da sessão](/bluemux/pt-BR/docs/session-status/)** — de onde vem o status.
- **[Quick prompts e anexos](/bluemux/pt-BR/docs/quick-prompts-attachments/)** — o que a barra de input faz.
