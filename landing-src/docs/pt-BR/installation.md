---
title: Instalação
description: Opções de instalação — npx, global, app nativo do macOS ou direto do código-fonte.
eyebrow: Primeiros passos
permalink: /pt-BR/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

Se você rodou `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` no [Início rápido](/bluemux/pt-BR/docs/quickstart/) e isso já bastou, está tudo certo. Esta página é para quem quer uma instalação persistente, um app de desktop ou rodar a partir do código-fonte.

## Requisitos

- **macOS 13+ ou Linux** — Windows não é suportado. O WSL2 normalmente funciona, mas está fora do nosso escopo de testes.
- **[Node.js](https://nodejs.org) 20 ou mais novo** — verifique com `node -v`.
- **[tmux](https://github.com/tmux/tmux)** — qualquer versão 3.0+.

## Métodos de instalação

### npx (sem instalar)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

Baixa o bluemux na primeira execução e armazena em cache em `~/.npm/_npx/`. Ideal para experimentar ou rodar pontualmente em uma máquina remota. Cada execução usa a versão publicada mais recente.

### Instalação global

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm e yarn funcionam do mesmo jeito (`pnpm add -g bluemux` / `yarn global add bluemux`). As execuções seguintes ficam mais rápidas porque nada precisa ser resolvido. Atualize com `cd ~/bluemux && git pull && ./setup.sh`.

O binário também está disponível como `pmux`, para encurtar.

### App nativo do macOS

Baixe o `.dmg` mais recente em [Releases](https://github.com/am-consultingai/bluemux/releases/latest) — temos builds para Apple Silicon e Intel. Auto-update incluído.

O app empacota Node, tmux e o servidor bluemux, e ainda adiciona:

- Um ícone na barra de menu mostrando o status do servidor
- Notificações nativas (separadas das Web Push)
- Início automático no login (alterne em **Configurações → Geral**)

### Rodando direto do código-fonte

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

Para desenvolvimento (hot reload):

```bash
pnpm dev
```

## Porta e variáveis de ambiente

O bluemux escuta na porta **28022** (web + ssh, brincadeira nossa). Sobrescreva com `PORT`:

```bash
PORT=9000 bluemux
```

O log é controlado por `LOG_LEVEL` (padrão `info`) e `LOG_LEVELS` para overrides por módulo:

```bash
LOG_LEVEL=debug bluemux
# debug apenas no módulo de hooks do Claude
LOG_LEVELS=hooks=debug bluemux
# vários módulos de uma vez
LOG_LEVELS=hooks=debug,status=warn bluemux
```

Níveis disponíveis: `trace` · `debug` · `info` · `warn` · `error` · `fatal`. Módulos não listados em `LOG_LEVELS` caem em `LOG_LEVEL`.

Veja [Portas e variáveis de ambiente](/bluemux/pt-BR/docs/ports-env-vars/) para a lista completa.

## Iniciar no boot

{% call callout('tip', 'Opção mais simples') %}
Se você usa o app de macOS, ative **Configurações → Geral → Iniciar no login**. Sem scripts.
{% endcall %}

No Linux com systemd, e no WSL, basta um comando. Ele precisa de uma instalação global, não do `npx`. Em uma cópia do repositório, execute antes `pnpm build` e use `node bin/bluemux.js` em vez de `bluemux`:

```bash
bluemux service install
```

A partir daí, o bluemux inicia com o computador e continua rodando depois que você encerra a sessão. `PORT` e `HOST` são salvos se estiverem definidos quando você executa o comando. Reiniciar ou parar o serviço não fecha seus terminais.

No WSL, o comando também coloca um pequeno script, `bluemux-<distribuição>.vbs`, na pasta Inicializar do Windows. Esse script abre o WSL em segundo plano quando você entra no Windows, porque o WSL não inicia nem continua aberto sozinho.

| Comando | O que faz |
|---|---|
| `bluemux service status` | Mostra se o serviço está instalado e rodando |
| `bluemux service uninstall` | Desfaz a instalação; terminais e dados são mantidos |
| `systemctl --user restart bluemux` | Reinicia o bluemux |

Execute `bluemux service install` de novo depois de atualizar o bluemux ou mudar para outra versão do Node.js. O comando reinicia o bluemux e mantém os valores salvos de `PORT` e `HOST`. Depois de `wsl --shutdown`, abra o script da pasta Inicializar ou entre no Windows de novo.

No macOS sem o app, embrulhe o `bluemux` num launchd.

## Atualizando

| Método | Comando |
|---|---|
| npx | automático (sempre a versão mais recente) |
| npm global | `cd ~/bluemux && git pull && ./setup.sh` |
| App de macOS | automático (atualiza ao iniciar) |
| Código-fonte | `git pull && pnpm install && pnpm start` |

## Desinstalar

```bash
bluemux service uninstall         # se ele inicia com o computador
npm uninstall -g bluemux          # ou pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # apaga configurações e dados de sessão
```

O app nativo é arrastado para a Lixeira normalmente. Veja [Diretório de dados](/bluemux/pt-BR/docs/data-directory/) para saber exatamente o que fica em `~/.bluemux/`.
