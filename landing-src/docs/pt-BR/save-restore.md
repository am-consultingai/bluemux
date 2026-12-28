---
title: Salvar e restaurar layouts
description: Por que suas abas voltam exatamente onde você as deixou, mesmo após um reboot do servidor.
eyebrow: Workspaces e Terminal
permalink: /pt-BR/docs/save-restore/index.html
---
{% from "docs/callouts.njk" import callout %}

O bluemux foi construído em torno da ideia de que fechar uma aba do navegador não deveria encerrar uma sessão. Duas peças trabalham juntas: o tmux mantém os shells rodando, e `~/.bluemux/workspaces.json` lembra do layout.

## O que é persistido

Tudo que você consegue ver em um workspace:

- Abas e a ordem delas
- Divisões de painéis e suas proporções
- O que cada aba mostra — Terminal, Codex, Diff, Navegador web
- Diretório de trabalho de cada shell
- Grupos, nomes e ordem dos workspaces

`workspaces.json` é atualizado de forma transacional a cada mudança de layout, então o arquivo sempre reflete o estado atual. Veja [Diretório de dados](/bluemux/pt-BR/docs/data-directory/) para o mapa completo dos arquivos em disco.

## Fechando o navegador

Feche a aba, atualize, baixe a tampa do laptop. Nada disso encerra sessões.

Cada shell vive em uma sessão tmux no socket dedicado `purple` — totalmente isolado do seu `~/.tmux.conf` pessoal. Reabra `http://localhost:28022` uma hora depois e o WebSocket reconecta na mesma sessão tmux, recompõe o scrollback e devolve o PTY ativo ao xterm.js.

Você não restaura nada; você reconecta.

{% call callout('tip', 'No celular também') %}
A mesma coisa vale no celular. Feche o PWA, bloqueie o aparelho, volte amanhã — o painel reconecta com tudo no lugar.
{% endcall %}

## Recuperando após um reboot do servidor

Um reboot mata os processos tmux — eles são apenas processos do SO. O bluemux trata isso na próxima inicialização:

1. **Lê o layout** — `workspaces.json` descreve cada workspace, painel e aba.
2. **Pergunta sobre o Claude** — quando você abre o bluemux, *Restaurar a sessão anterior?* lista as conversas do Claude que estavam abertas, tanto as iniciadas pelo menu quanto as que você abriu digitando `claude`. Restaure todas ou só algumas; cada uma continua com `claude --resume {sessionId}` na própria pasta e aba.
3. **Recria os terminais** — um terminal comum inicia de novo no diretório de trabalho salvo quando você abre a aba dele.

Se você escolher **Agora não**, nada se perde: cada uma dessas abas oferece **Restaurar conversa**, e a pergunta volta na próxima inicialização. **Não restaurar** faz o bluemux esquecê-las; elas continuam na lista de sessões. Uma conversa da qual você já tinha saído antes do reboot não aparece na lista.

Em **Configurações → Agente → Conversas após reiniciar**, você também pode escolher que todas sejam reabertas sem perguntar, ou nenhuma.

O Claude é restaurado com as opções do próprio bluemux. As opções que você mesmo digitou, como outro modelo, não são lembradas.

## O que não volta

Algumas coisas não conseguem ser persistidas:

- **Estado em memória do shell** — variáveis de ambiente que você definiu, jobs em background, REPLs no meio de uma execução.
- **Processos em primeiro plano que não sejam `claude`** — buffers do `vim`, `htop`, `docker logs -f`. O shell volta no mesmo diretório; o processo, não.

Esse é o contrato padrão do tmux: o shell sobrevive, mas os processos dentro dele não necessariamente.

## Controle manual

Você normalmente não precisa mexer nisso, mas para os curiosos:

- O socket do tmux se chama `purple`. Inspecione com `tmux -L bluemux ls`.
- As sessões são nomeadas `pt-{workspaceId}-{paneId}-{tabId}`.
- Editar `workspaces.json` enquanto o bluemux está rodando é inseguro — o servidor o mantém aberto e grava por cima.

Para a história mais profunda (protocolo binário, backpressure, observação de JSONL) veja [Como funciona](/bluemux/#how) na landing page.

## Próximos passos

- **[Workspaces e grupos](/bluemux/pt-BR/docs/workspaces-groups/)** — o que é salvo por workspace.
- **[Abas e painéis](/bluemux/pt-BR/docs/tabs-panes/)** — o que é salvo por aba.
- **[Suporte a navegadores](/bluemux/pt-BR/docs/browser-support/)** — peculiaridades conhecidas em torno de abas em background no mobile e reconexões.
