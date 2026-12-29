---
title: Abas e painéis
description: Como funcionam as abas dentro de um workspace, como dividir painéis e os atalhos para mover o foco entre eles.
eyebrow: Workspaces e Terminal
permalink: /pt-BR/docs/tabs-panes/index.html
---
{% from "docs/callouts.njk" import callout %}

Um workspace é dividido em **painéis**, e cada painel guarda uma pilha de **abas**. As divisões dão visualizações paralelas; as abas permitem que um único painel hospede vários shells sem roubar espaço da tela.

## Abas

Toda aba é um shell de verdade conectado a uma sessão tmux. O título da aba vem do processo em primeiro plano — digite `vim` e a aba renomeia sozinha; saia e ela volta a mostrar o nome do diretório.

| Ação | macOS | Linux / Windows |
|---|---|---|
| Nova aba | <kbd>⌘T</kbd> | <kbd>Ctrl+T</kbd> |
| Fechar aba | <kbd>⌘W</kbd> | <kbd>Ctrl+W</kbd> |
| Aba anterior | <kbd>⌘⇧[</kbd> | <kbd>Ctrl+Shift+[</kbd> |
| Próxima aba | <kbd>⌘⇧]</kbd> | <kbd>Ctrl+Shift+]</kbd> |
| Ir para aba 1–9 | <kbd>⌃1</kbd> – <kbd>⌃9</kbd> | <kbd>Alt+1</kbd> – <kbd>Alt+9</kbd> |

Arraste uma aba na barra de abas para reordenar. O botão **+** ao final da barra abre o mesmo menu de nova aba que <kbd>⌘T</kbd>.

{% call callout('tip', 'Mais do que terminais') %}
O menu de nova aba permite escolher **Claude**, **Codex**, **Lista de sessoes**, **Terminal** ou **Web Browser**. Todos são abas — você pode misturá-los no mesmo painel e alternar com os atalhos acima.
{% endcall %}

## Renomear uma aba e o Claude dela

Clique duas vezes em uma aba para renomeá-la. Se o Claude estiver rodando nela, a sessão recebe o mesmo nome, e é com ele que você a encontra na lista de sessões e no `claude --resume`. No sentido inverso, `/rename` no Claude renomeia a aba.

- O bluemux só digita o comando no Claude quando o Claude está ocioso, o campo de entrada dele está vazio e você não pressiona nenhuma tecla há alguns segundos. Até lá, ele espera; o que você estiver digitando não é alterado.
- Nomes que o Claude inventa por conta própria não renomeiam a aba.
- Um nome que veio do Claude some quando você inicia outra conversa na aba. Um nome que você deu à aba permanece.
- Se duas sessões em execução tiverem o mesmo nome, o Claude acrescenta algo ao da segunda. A aba mantém o seu nome.

Para desativar, vá em **Configurações → Agente → Um só nome para o workspace, a aba e o Claude**.

Renomear um workspace, sua aba ou a sessão do Claude nela (/rename) renomeia os três. Um workspace com várias abas mantém o próprio nome.

**Iniciar o Claude com Remote Control**: Permite continuar as sessões iniciadas pelo bluemux no app do Claude e em claude.ai, com a sua conta do Claude.

## Dividindo painéis

As abas compartilham o mesmo espaço de tela. Para ver duas coisas ao mesmo tempo, divida o painel.

| Ação | macOS | Linux / Windows |
|---|---|---|
| Dividir à direita | <kbd>⌘D</kbd> | <kbd>Ctrl+D</kbd> |
| Dividir para baixo | <kbd>⌘⇧D</kbd> | <kbd>Ctrl+Shift+D</kbd> |

Uma nova divisão herda o diretório padrão do workspace e começa com uma aba de terminal vazia. Cada painel tem sua própria barra de abas, então o painel da direita pode hospedar o visualizador de diff enquanto o da esquerda roda `claude`.

## Mova o foco entre painéis

Use os atalhos direcionais — eles percorrem a árvore de divisões, então <kbd>⌘⌥→</kbd> a partir de um painel profundamente aninhado ainda cai no painel visualmente adjacente.

| Ação | macOS | Linux / Windows |
|---|---|---|
| Foco à esquerda | <kbd>⌘⌥←</kbd> | <kbd>Ctrl+Alt+←</kbd> |
| Foco à direita | <kbd>⌘⌥→</kbd> | <kbd>Ctrl+Alt+→</kbd> |
| Foco acima | <kbd>⌘⌥↑</kbd> | <kbd>Ctrl+Alt+↑</kbd> |
| Foco abaixo | <kbd>⌘⌥↓</kbd> | <kbd>Ctrl+Alt+↓</kbd> |

## Redimensionar e equalizar

Arraste o divisor entre painéis para controle fino, ou use o teclado.

| Ação | macOS | Linux / Windows |
|---|---|---|
| Redimensionar à esquerda | <kbd>⌘⌃⇧←</kbd> | <kbd>Ctrl+Alt+Shift+←</kbd> |
| Redimensionar à direita | <kbd>⌘⌃⇧→</kbd> | <kbd>Ctrl+Alt+Shift+→</kbd> |
| Redimensionar acima | <kbd>⌘⌃⇧↑</kbd> | <kbd>Ctrl+Alt+Shift+↑</kbd> |
| Redimensionar abaixo | <kbd>⌘⌃⇧↓</kbd> | <kbd>Ctrl+Alt+Shift+↓</kbd> |
| Equalizar divisões | <kbd>⌘⌥=</kbd> | <kbd>Ctrl+Alt+=</kbd> |

Equalizar é o jeito mais rápido de resetar um layout que tomou proporções extremas e ficou inutilizável.

## Limpar a tela

<kbd>⌘K</kbd> limpa o terminal do painel atual, do mesmo jeito que a maioria dos terminais nativos. O processo do shell continua rodando; só o buffer visível é apagado.

| Ação | macOS | Linux / Windows |
|---|---|---|
| Limpar tela | <kbd>⌘K</kbd> | <kbd>Ctrl+K</kbd> |

## Colar

<kbd>Ctrl+V</kbd> cola texto no Linux e no Windows. Se a área de transferência não tiver texto, por exemplo só uma imagem, a tecla vai para o programa, e o Claude Code pode ler a imagem por conta própria. No vim, use <kbd>Ctrl+Q</kbd> para iniciar uma seleção em bloco.

## Abas sobrevivem a tudo

Fechar uma aba mata a sua sessão tmux. Fechar o *navegador*, atualizar a página ou perder a rede não — toda aba continua rodando no servidor. Volte e os mesmos painéis, divisões e abas ressurgem.

Para a história de recuperação após reboots do servidor, veja [Salvar e restaurar layouts](/bluemux/pt-BR/docs/save-restore/).

## Próximos passos

- **[Salvar e restaurar layouts](/bluemux/pt-BR/docs/save-restore/)** — como esse layout fica preservado.
- **[Atalhos de teclado](/bluemux/pt-BR/docs/keyboard-shortcuts/)** — todos os atalhos em uma tabela.
- **[Painel de Git workflow](/bluemux/pt-BR/docs/git-workflow/)** — um tipo de aba útil para colocar em uma divisão.
