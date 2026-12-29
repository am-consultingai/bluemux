---
title: Início rápido
description: Coloque o bluemux para rodar em menos de um minuto, com Node.js e tmux.
eyebrow: Primeiros passos
permalink: /pt-BR/docs/quickstart/index.html
---
{% from "docs/callouts.njk" import callout %}

O bluemux é um multiplexador web-nativo que gerencia todas as suas sessões do Claude Code em um único painel, apoiado por `tmux` para persistência e pensado para uso tanto no desktop quanto no celular.

## Antes de começar

Você precisa de duas coisas na máquina que vai hospedar o bluemux.

- **Node.js 20 ou mais novo** — verifique com `node -v`.
- **tmux** — verifique com `tmux -V`. Qualquer versão 3.0+ serve.

{% call callout('note', 'Apenas macOS / Linux') %}
O Windows não é oficialmente suportado. O bluemux depende de `node-pty` e tmux, que não rodam nativamente no Windows. O WSL2 normalmente funciona, mas está fora do nosso escopo de testes.
{% endcall %}

## Execute

Um comando. Sem necessidade de instalação global.

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

O bluemux vai subir na porta `28022`. Abra no navegador:

```
http://localhost:28022
```

Na primeira execução, um guia leva você pela configuração, com ou [sem senha](/bluemux/pt-BR/docs/security-auth/#sem-senha-neste-computador), e cria o seu primeiro workspace.

{% call callout('tip') %}
Prefere uma instalação persistente? `pnpm add -g bluemux && bluemux` funciona da mesma forma. Atualizar é só rodar `pnpm up -g bluemux`.
{% endcall %}

## Abra uma sessão Claude

No painel:

1. Clique em **Nova aba** em qualquer workspace.
2. Escolha **Claude** (ou simplesmente rode `claude` em um terminal comum).
3. O bluemux mostra o status na aba e no workspace, e avisa você quando o Claude termina ou precisa de você.

A sessão persiste mesmo se você fechar o navegador — o tmux mantém o processo vivo no servidor. Depois de um reboot, o bluemux pergunta quais das conversas abertas do Claude você quer restaurar.

## Acesse pelo celular

Por padrão, o bluemux só escuta em `localhost`. Para acesso externo seguro, use o Tailscale Serve (WireGuard + HTTPS automático, sem port forwarding):

```bash
tailscale serve --bg 28022
```

Abra `https://<máquina>.<tailnet>.ts.net` no celular, toque em **Compartilhar → Adicionar à Tela de Início**, e o bluemux vira um PWA que recebe notificações Web Push em segundo plano.

Veja [Acesso via Tailscale](/bluemux/pt-BR/docs/tailscale/) para a configuração completa, ou pule para [Configuração de PWA](/bluemux/pt-BR/docs/pwa-setup/) para detalhes de iOS e Android.

## Próximos passos

- **[Instalação](/bluemux/pt-BR/docs/installation/)** — detalhes por plataforma, app nativo do macOS, autostart.
- **[Suporte a navegadores](/bluemux/pt-BR/docs/browser-support/)** — matriz de compatibilidade desktop e mobile.
- **[Primeira sessão](/bluemux/pt-BR/docs/first-session/)** — um tour guiado pelo painel.
- **[Atalhos de teclado](/bluemux/pt-BR/docs/keyboard-shortcuts/)** — todos os atalhos em uma tabela.
