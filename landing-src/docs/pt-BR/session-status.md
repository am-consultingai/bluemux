---
title: Status da sessão
description: Como o bluemux sabe se o Claude ou o Codex está trabalhando, esperando você ou já terminou.
eyebrow: Claude Code e Codex
permalink: /pt-BR/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

Toda aba com o Claude, e toda aba Codex, diz num relance o que está fazendo, e o workspace dela soma tudo: "1 precisa de você", "2 trabalhando", "1 concluída". Esta página explica de onde esses estados vêm.

## Os quatro estados

| Estado | Indicador | Significado |
|---|---|---|
| **Idle** | nenhum na aba, anel cinza na barra lateral | O Claude está esperando o seu próximo prompt. |
| **Busy** | spinner | O Claude está processando — lendo, editando, executando ferramentas. |
| **Needs input** | pulso âmbar | Um prompt de permissão ou pergunta está aguardando você. |
| **Review** | pulso roxo | O Claude terminou e tem algo para você conferir. |

Um quinto valor, **unknown**, aparece brevemente para abas que estavam `busy` quando o servidor reiniciou. Ele se resolve sozinho assim que o bluemux consegue verificar a sessão de novo.

## De onde vêm os estados

O **Claude** grava um pequeno arquivo para cada sessão em execução em `~/.claude/sessions/`, com o status e o terminal em que ela roda. O bluemux lê esses arquivos, então tanto faz se você iniciou o Claude pelo bluemux ou digitou `claude` por conta própria. Versões mais antigas do Claude, que não informam o status ali, são acompanhadas por hooks, que só o Claude iniciado pelo bluemux tem.

O **Codex** informa o status por hooks que o bluemux adiciona ao iniciá-lo.

"Review" significa que o Claude ou o Codex respondeu de fato. Se você pressiona <kbd>Esc</kbd>, ou roda um comando que não tem resposta, a aba volta para idle sem notificação.

Uma verificação mais lenta, a cada 30–60 segundos, corrige mudanças perdidas e percebe sessões cujo processo foi morto.

## Depois de um restart do servidor

Uma sessão que terminou enquanto o bluemux estava fora aparece como **review**. Nada do que aconteceu nesse meio-tempo envia push; você só é notificado sobre eventos *novos*.

## Onde o estado aparece

- Workspace na barra lateral, em palavras; destacado em âmbar enquanto algo precisa de você, a menos que seja o que está aberto
- Ponto em cada aba
- Contagens do ícone de sino e a folha de notificações
- Título da aba do navegador (conta itens que pedem atenção)
- Notificações Web Push e de desktop para `needs-input` e `ready-for-review`

## Quanto do contexto do Claude está ocupado

Um número como `312K` em uma aba diz quantos tokens há no contexto do Claude. Ele aparece a partir de 10%, fica âmbar quando o contexto chega à metade e vermelho em 80%. Um workspace mostra o Claude com o contexto mais cheio, por exemplo `312K / 1M`.

Passe o mouse sobre o número em uma aba para ver os detalhes: o contexto e o que a sessão já usou até agora (**entrada** é a entrada nova, incluindo as gravações em cache; **cache** é a entrada lida de novo do cache). Depois de compactar, o número some até a próxima resposta do Claude. No celular, toque no número na lista de abas.

Se você limitou o contexto com `/autocompact` (ou `autoCompactWindow` em `~/.claude/settings.json`), as cores e a porcentagem são calculadas sobre esse limite. O bluemux não enxerga um limite definido em outro lugar, por exemplo em uma variável de ambiente. Se o Claude não informa o tamanho da janela de contexto, o bluemux se baseia no modelo.

Você pode desativar os números em **Configurações → Agente → Mostrar tamanho do contexto**.

## Próximos passos

- **[Prompts de permissão](/bluemux/pt-BR/docs/permission-prompts/)** — o que fazer quando uma sessão precisa de você.
- **[Visualização de sessão ao vivo](/bluemux/pt-BR/docs/live-session-view/)** — como o Claude e o Codex aparecem em uma aba.
- **[Primeira sessão](/bluemux/pt-BR/docs/first-session/)** — o tour pelo painel, em contexto.
