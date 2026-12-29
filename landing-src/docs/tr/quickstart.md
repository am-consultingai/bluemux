---
title: Hızlı başlangıç
description: Node.js ve tmux ile bluemux'ı bir dakikadan kısa sürede çalıştırın.
eyebrow: Başlarken
permalink: /tr/docs/quickstart/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux web tabanlı bir multiplexer'dır. Her Claude Code oturumunu tek bir panelde yönetir, kalıcılık için `tmux`'a yaslanır ve hem masaüstü hem telefon kullanımına göre tasarlanmıştır.

## Başlamadan önce

bluemux'ı çalıştıracağınız makinede iki şeye ihtiyaç var.

- **Node.js 20 veya üstü** — `node -v` ile kontrol edin.
- **tmux** — `tmux -V` ile kontrol edin. 3.0+ herhangi bir sürüm yeterli.

{% call callout('note', 'Yalnızca macOS / Linux') %}
Windows resmi olarak desteklenmez. bluemux, Windows'ta yerel olarak çalışmayan `node-pty` ve tmux'a dayanır. WSL2 genelde çalışır ama test matrisimizin dışındadır.
{% endcall %}

## Çalıştırın

Tek komut. Global kuruluma gerek yok.

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

bluemux'ın `28022` portunda başladığını göreceksiniz. Tarayıcıyı açın:

```
http://localhost:28022
```

İlk açılışta, parolalı veya [parolasız](/bluemux/tr/docs/security-auth/#bu-bilgisayarda-parolasız-kullanım) kurulum adım adım gösterilir ve ilk çalışma alanınız oluşturulur.

{% call callout('tip') %}
Kalıcı kurulum mu istiyorsunuz? `pnpm add -g bluemux && bluemux` aynı şekilde çalışır. Güncellemek için tek komut yeter: `pnpm up -g bluemux`.
{% endcall %}

## Bir Claude oturumu açın

Panelden:

1. Herhangi bir çalışma alanında **Yeni sekme**'ye tıklayın.
2. **Claude**'u seçin (veya basitçe sade bir terminalde `claude` çalıştırın).
3. bluemux, Claude'un durumunu sekmede ve çalışma alanında gösterir; Claude bitirdiğinde veya size ihtiyaç duyduğunda bildirim gönderir.

Tarayıcıyı kapatsanız bile oturum yaşar — tmux süreci sunucuda canlı tutar. Makine yeniden başlatıldıktan sonra bluemux, açık olan Claude konuşmalarından hangilerinin geri yükleneceğini sorar.

## Telefonunuzdan erişin

Varsayılanda bluemux yalnızca `localhost`'u dinler. Güvenli dış erişim için Tailscale Serve kullanın (WireGuard + otomatik HTTPS, port yönlendirme yok):

```bash
tailscale serve --bg 28022
```

Telefonunuzda `https://<machine>.<tailnet>.ts.net` adresini açın, **Paylaş → Ana Ekrana Ekle**'ye dokunun ve bluemux arka planda Web Push bildirimleri alan bir PWA olur.

Tam kurulum için [Tailscale erişimi](/bluemux/tr/docs/tailscale/) sayfasına bakın; iOS ve Android ayrıntıları için [PWA kurulumu](/bluemux/tr/docs/pwa-setup/) sayfasına geçin.

## Sıradaki adımlar

- **[Kurulum](/bluemux/tr/docs/installation/)** — platform ayrıntıları, macOS yerel uygulaması, otomatik başlatma.
- **[Tarayıcı desteği](/bluemux/tr/docs/browser-support/)** — masaüstü ve mobil uyumluluk matrisi.
- **[İlk oturum](/bluemux/tr/docs/first-session/)** — panelin rehberli turu.
- **[Klavye kısayolları](/bluemux/tr/docs/keyboard-shortcuts/)** — tüm bağlamalar tek tabloda.
