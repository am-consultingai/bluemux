---
title: Referência da CLI
description: Cada subcomando e flag dos binários bluemux e pmux.
eyebrow: Referência
permalink: /pt-BR/docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

O `bluemux` vem com duas formas de usar o binário: como starter de servidor (`bluemux` / `bluemux start`) e como wrapper de uma API HTTP (`bluemux <subcomando>`) que conversa com um servidor em execução. O alias curto `pmux` é idêntico.

## Dois papéis, um binário

| Forma | O que faz |
|---|---|
| `bluemux` | Inicia o servidor. Igual a `bluemux start`. |
| `bluemux <subcomando>` | Conversa com a API HTTP da CLI de um servidor em execução. |
| `pmux ...` | Alias para `bluemux ...`. |

O dispatcher em `bin/bluemux.js` extrai o primeiro argumento: subcomandos conhecidos roteiam para `bin/cli.js`; qualquer outra coisa (ou nenhum argumento) inicia o servidor.

## Iniciando o servidor

```bash
bluemux              # padrão
bluemux start        # mesma coisa, explícito
PORT=9000 bluemux    # porta customizada
HOST=all bluemux     # bind em todo lugar
```

Veja [Portas e variáveis de ambiente](/bluemux/pt-BR/docs/ports-env-vars/) para a interface completa de env.

O servidor imprime as URLs em que está bindado, o modo e o status de auth:

```
  ⚡ bluemux  v0.x.x
  ➜  Available on:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Mode:   production
  ➜  Auth:   configured
```

Se `28022` já estiver em uso, o servidor encerra com um erro.

## Subcomandos

Todos os subcomandos, exceto `service`, exigem um servidor em execução. Eles leem a porta de `~/.bluemux/port` e o token de auth de `~/.bluemux/cli-token`, ambos gravados automaticamente no start do servidor.

| Comando | Propósito |
|---|---|
| `bluemux workspaces` | Lista workspaces |
| `bluemux tab list [-w WS]` | Lista abas (opcionalmente escopadas a um workspace) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | Cria uma nova aba |
| `bluemux tab send -w WS TAB_ID CONTENT...` | Envia input para uma aba |
| `bluemux tab status -w WS TAB_ID` | Inspeciona o status de uma aba |
| `bluemux tab result -w WS TAB_ID` | Captura o conteúdo atual do painel da aba |
| `bluemux tab close -w WS TAB_ID` | Fecha uma aba |
| `bluemux tab browser ...` | Dirige uma aba `web-browser` (somente Electron) |
| `bluemux api-guide` | Imprime a referência completa da API HTTP |
| `bluemux service install \| uninstall \| status` | [Inicia o bluemux com o computador](/bluemux/pt-BR/docs/installation/#iniciar-no-boot) (Linux com systemd, WSL) |
| `bluemux help` | Mostra uso |

A saída é JSON, salvo nota em contrário. `--workspace` e `-w` são intercambiáveis.

### Tipos de painel em `tab create`

A flag `-t` / `--type` escolhe o tipo de painel. Valores válidos:

| Valor | Painel |
|---|---|
| `terminal` | Shell comum |
| `claude-code` | Aba de terminal com `claude` já em execução |
| `codex-cli` | Aba Codex |
| `agent-sessions` | Lista de sessões recentes do Claude e do Codex |
| `web-browser` | Navegador embutido (somente Electron) |
| `diff` | Painel de Git diff |

Sem `-t`, você ganha um terminal comum.

### Subcomandos `tab browser`

Eles só funcionam quando o tipo de painel da aba é `web-browser`, e só no app Electron de macOS — a ponte retorna 503 caso contrário.

| Subcomando | O que retorna |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | URL e título atuais |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG. Com `-o`, salva em disco; sem, retorna base64. `--full` captura a página inteira. |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | Entradas recentes do console (ring buffer, 500 entradas) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | Entradas recentes de rede; `--request ID` busca um corpo |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | Avalia uma expressão JS e serializa o resultado |

## Exemplos

```bash
# Encontre seu workspace
bluemux workspaces

# Inicie o Claude em uma nova aba do workspace ws-MMKl07
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# Envie um prompt (TAB_ID vem de `tab list`)
bluemux tab send -w ws-MMKl07 tb-abc "Refatore src/lib/auth.ts para remover o caminho do cookie"

# Acompanhe seu estado
bluemux tab status -w ws-MMKl07 tb-abc

# Capture o painel
bluemux tab result -w ws-MMKl07 tb-abc

# Screenshot página inteira de uma aba web-browser
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## Autenticação

Cada subcomando envia `x-pmux-token: $(cat ~/.bluemux/cli-token)` e é verificado no servidor via `timingSafeEqual`. O arquivo `~/.bluemux/cli-token` é gerado no primeiro start do servidor com `randomBytes(32)` e gravado em modo `0600`.

Se você precisa dirigir a CLI de outro shell ou um script que não consegue ver `~/.bluemux/`, defina as env vars:

| Variável | Padrão | Efeito |
|---|---|---|
| `PMUX_PORT` | conteúdo de `~/.bluemux/port` | Porta com a qual a CLI fala |
| `PMUX_TOKEN` | conteúdo de `~/.bluemux/cli-token` | Bearer token enviado como `x-pmux-token` |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
O token CLI dá acesso completo ao servidor. Trate como senha. Não cole em chat, não commite, não exponha como build env var. Rotacione apagando `~/.bluemux/cli-token` e reiniciando o servidor.
{% endcall %}

## update-notifier

O `bluemux` checa o npm por uma versão mais nova a cada execução (via `update-notifier`) e imprime um banner se houver. Desligue com `NO_UPDATE_NOTIFIER=1` ou qualquer um dos [opt-outs padrão do `update-notifier`](https://github.com/yeoman/update-notifier#user-settings).

## API HTTP completa

`bluemux api-guide` imprime a referência completa da API HTTP para cada endpoint `/api/cli/*`, incluindo corpos de requisição e formatos de resposta — útil quando você quer dirigir o bluemux direto via `curl` ou outro runtime.

## Próximos passos

- **[Portas e variáveis de ambiente](/bluemux/pt-BR/docs/ports-env-vars/)** — `PMUX_PORT` / `PMUX_TOKEN` na superfície de env mais ampla.
- **[Arquitetura](/bluemux/pt-BR/docs/architecture/)** — com o que a CLI está realmente conversando.
- **[Solução de problemas](/bluemux/pt-BR/docs/troubleshooting/)** — quando a CLI diz "is the server running?".
