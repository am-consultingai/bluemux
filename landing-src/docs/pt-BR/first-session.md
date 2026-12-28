---
title: Primeira sessão
description: Um tour guiado pelo painel — de um workspace em branco à sua primeira sessão Claude, rodando e monitorada.
eyebrow: Primeiros passos
permalink: /pt-BR/docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

O bluemux já está rodando (se ainda não, veja o [Início rápido](/bluemux/pt-BR/docs/quickstart/)). Esta página percorre o que a UI realmente faz, para que os primeiros minutos pareçam menos abstratos.

## O painel

Quando você abre `http://localhost:28022`, cai em um **workspace**. Pense em um workspace como uma pasta de abas relacionadas — uma para o projeto em que você está fazendo Claude-coding, outra para a documentação que está escrevendo, outra para trabalhos pontuais no shell.

O layout:

- **Barra lateral à esquerda** — workspaces e sessões, badges de status do Claude, widget de rate-limit, notas, estatísticas
- **Área principal** — painéis dentro do workspace atual; cada painel pode ter várias abas
- **Barra superior** — nome do workspace, controles de divisão, configurações

Alterne a barra lateral a qualquer momento com <kbd>⌘B</kbd>. Mude o modo Workspace/Sessões na barra lateral com <kbd>⌘⇧B</kbd>.

## Crie um workspace

A primeira execução já entrega um workspace padrão. Para adicionar outro:

1. Clique em **+ Workspace** na barra lateral, ou pressione <kbd>⌘N</kbd>.
2. Escolha uma pasta. As pastas correspondentes aparecem enquanto você digita; <kbd>Tab</kbd> completa o nome como em um terminal, e as pastas que você já usou ficam no topo.
3. **Abrir Claude** (<kbd>Enter</kbd>) inicia o Claude nessa pasta; **Abrir terminal** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>) abre um shell comum.

Você pode reordenar e renomear workspaces depois, arrastando na barra lateral.

## Abra sua primeira aba

O workspace abre com essa única aba. Adicione outras com <kbd>⌘T</kbd> ou pelo botão **+** na barra de abas.

Escolha o que ela deve rodar:

- **Terminal** — um shell em branco. Bom para `vim`, `docker`, scripts.
- **Claude** — um terminal com `claude` já rodando.

{% call callout('tip', 'Digitar claude também funciona') %}
Se você mesmo rodar `claude` em uma aba Terminal, o bluemux percebe e mostra o status do mesmo jeito.
{% endcall %}

## Leia o status da sessão

Olhe o seu workspace na **barra lateral**. Ele diz quantas sessões precisam de você, estão trabalhando ou já terminaram. Cada aba mostra um destes estados:

| Estado | Significado |
|---|---|
| **Idle** (sem ponto; um anel cinza na barra lateral) | O Claude está esperando seu próximo input. |
| **Busy** (spinner) | O Claude está trabalhando — lendo arquivos, executando ferramentas. |
| **Needs input** (âmbar) | O Claude bateu em um prompt de permissão ou fez uma pergunta. |
| **Review** (roxo) | Trabalho concluído, Claude parou; tem algo para você conferir. |

As transições são quase instantâneas. Veja [Status da sessão](/bluemux/pt-BR/docs/session-status/) para entender como isso é detectado.

## Responda a um prompt de permissão

Quando o Claude pede para rodar uma ferramenta ou editar um arquivo, a aba e o workspace dela ficam âmbar. Se você ativou as notificações e o bluemux não está aberto em nenhuma tela, o celular avisa você. Responda no terminal do Claude com as teclas de número. Mais em [Prompts de permissão](/bluemux/pt-BR/docs/permission-prompts/).

## Divida e alterne

Com uma aba aberta, experimente:

- <kbd>⌘D</kbd> — divide o painel atual à direita
- <kbd>⌘⇧D</kbd> — divide para baixo
- <kbd>⌘⌥←/→/↑/↓</kbd> — move o foco entre divisões
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — aba anterior / próxima

Lista completa em [Atalhos de teclado](/bluemux/pt-BR/docs/keyboard-shortcuts/).

## Salvar e restaurar

Feche o navegador. Suas abas não vão a lugar nenhum — o tmux as mantém vivas no servidor. Volte daqui a uma hora (ou uma semana), e o bluemux restaura o layout exato, incluindo proporções de divisão e diretórios de trabalho.

Até um reboot do servidor é recuperável: ao reiniciar, o bluemux lê o layout salvo em `~/.bluemux/workspaces.json`, relança shells nos diretórios certos e pergunta quais das conversas abertas do Claude você quer restaurar.

## Acesse pelo celular

Rode:

```bash
tailscale serve --bg 28022
```

No celular, abra `https://<máquina>.<tailnet>.ts.net`, toque em **Compartilhar → Adicionar à Tela de Início** e conceda permissão para notificações. Agora você recebe alertas push para os estados **needs-input** e **review** mesmo com a aba fechada.

Passo a passo completo: [Configuração de PWA](/bluemux/pt-BR/docs/pwa-setup/) · [Web Push](/bluemux/pt-BR/docs/web-push/) · [Tailscale](/bluemux/pt-BR/docs/tailscale/).

## Próximos passos

- **[Atalhos de teclado](/bluemux/pt-BR/docs/keyboard-shortcuts/)** — todos os atalhos em uma tabela.
- **[Suporte a navegadores](/bluemux/pt-BR/docs/browser-support/)** — matriz de compatibilidade, em especial iOS Safari 16.4+.
- Explore a barra lateral: **Notas** (<kbd>⌘⇧E</kbd>) para o relatório diário com IA, **Estatísticas** (<kbd>⌘⇧U</kbd>) para análises de uso.
