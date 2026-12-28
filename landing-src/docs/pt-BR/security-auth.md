---
title: Segurança e autenticação
description: Como o bluemux protege o seu painel — senha hash com scrypt, dados apenas locais e HTTPS para acesso externo.
eyebrow: Mobile e Remoto
permalink: /pt-BR/docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

O bluemux é self-hosted e fica na sua máquina. Não há servidores externos, telemetria nem conta na nuvem. Tudo abaixo descreve as poucas peças que de fato guardam o seu painel.

## Configurando a senha

Na primeira vez que você abre o bluemux, a tela de onboarding pede para você escolher uma senha. Depois que envia:

- A senha é hashada com **scrypt** (salt aleatório de 16 bytes, chave derivada de 64 bytes).
- O hash é gravado em `~/.bluemux/config.json` como `scrypt:{salt}:{hash}` — o texto plano nunca é armazenado.
- Um `authSecret` separado (hex aleatório) é gerado e guardado junto. O bluemux o usa para assinar o cookie de sessão emitido após o login.

Visitas seguintes mostram uma tela de login que verifica sua senha com `crypto.timingSafeEqual` contra o hash armazenado.

{% call callout('note', 'Tamanho da senha') %}
O mínimo é curto (4 caracteres) para que setups apenas-localhost não fiquem chatos. Se você expõe o bluemux a um tailnet — ou a qualquer outro lugar — escolha algo mais forte. Logins falhos são limitados a 16 tentativas por 15 minutos por processo.
{% endcall %}

## Resetando a senha

Esqueceu? Você só precisa de acesso de shell ao host:

```bash
rm ~/.bluemux/config.json
```

Reinicie o bluemux (`pnpm start`, `npx bluemux@latest`, ou como você o iniciou) e a tela de onboarding reaparece para você escolher uma nova senha.

Isso apaga outras configurações guardadas no mesmo arquivo (tema, locale, tamanho de fonte, toggle de notificações etc.). Seus workspaces e abas vivem em `workspaces.json` e no diretório `workspaces/`, então os layouts ficam intactos.

## Requisições de outros sites

Seu navegador também envia o cookie de sessão quando uma página em outra porta do mesmo computador chama o bluemux. Por isso o bluemux verifica de onde vem cada requisição: WebSockets e tudo o que altera alguma coisa só são aceitos a partir das próprias páginas do bluemux. A CLI e os hooks usam um token em vez disso.

Outros sites também não podem exibir o bluemux dentro das próprias páginas (em um frame).

Se um reverse proxy repassa o host sem a porta, como faz o `$host` do nginx, só os nomes são comparados, e outros serviços no mesmo nome podem passar. Use `$http_host`.

Até a primeira senha ser definida, a configuração inicial só funciona quando você abre o bluemux em `localhost`, em um endereço IP ou em um nome `.ts.net`. Em um servidor iniciado com `INIT_PASSWORD`, ela funciona em qualquer endereço, depois que você entra com essa senha.

## Arquivos abertos pelo terminal

Não dá para confiar no que um terminal exibe, então <kbd>Ctrl</kbd> + clique só abre uma lista fixa de tipos de arquivo; tudo o que poderia ser executado é apenas mostrado na pasta. Páginas web (`html`) estão na lista, e os scripts delas rodam no seu navegador como os de qualquer página que você baixou. Veja [Integração com editor](/bluemux/pt-BR/docs/editor-integration/).

## HTTPS para acesso externo

O bind padrão é `localhost`, servido em HTTP plano. Tudo bem para a mesma máquina — mas no momento em que você acessa o bluemux de outro dispositivo, deveria estar em HTTPS.

- **Tailscale Serve** é o caminho recomendado: criptografia WireGuard mais cert Let's Encrypt automático. Veja [Acesso via Tailscale](/bluemux/pt-BR/docs/tailscale/).
- **Reverse proxy** (Nginx, Caddy etc.) também funciona, contanto que você encaminhe os headers `Upgrade` e `Connection` do WebSocket e o `Host` original.

O iOS Safari também exige HTTPS para instalação de PWA e registro de Web Push. Veja [Configuração de PWA](/bluemux/pt-BR/docs/pwa-setup/) e [Web Push](/bluemux/pt-BR/docs/web-push/).

## O que vive em `~/.bluemux/`

Tudo é local. Permissões em arquivos sensíveis são `0600`.

| Arquivo | O que guarda |
|---|---|
| `config.json` | hash scrypt da senha, secret de sessão, preferências do app |
| `workspaces.json` + `workspaces/` | lista de workspaces e layouts de painel/aba por workspace |
| `vapid-keys.json` | par VAPID de Web Push (gerado automaticamente) |
| `push-subscriptions.json` | assinaturas de push por dispositivo |
| `cli-token` | token compartilhado para hooks/CLI conversarem com o servidor local |
| `pmux.lock` | lock de instância única (`pid`, `port`, `startedAt`, `procId`) |
| `logs/` | arquivos de log pino com rotação |

Para o inventário completo e a tabela de reset, veja a referência fonte da verdade em [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md).

## Sem telemetria

O bluemux não faz nenhuma chamada para fora por conta própria. As únicas chamadas de rede que ele inicia são:

- Notificações Web Push que você assinou, enviadas pelos serviços de push do SO.
- Tudo que o CLI do Claude faz por si — isso é entre você e a Anthropic, não o bluemux.

Código e dados de sessão nunca saem da sua máquina.

## Próximos passos

- **[Acesso via Tailscale](/bluemux/pt-BR/docs/tailscale/)** — o caminho seguro para HTTPS externo.
- **[Configuração de PWA](/bluemux/pt-BR/docs/pwa-setup/)** — depois que a auth estiver resolvida, instale na tela de início.
- **[Notificações Web Push](/bluemux/pt-BR/docs/web-push/)** — alertas em background.
