---
title: Kurulum
description: Kurulum seçenekleri — npx, global, macOS yerel uygulaması veya kaynaktan çalıştırma.
eyebrow: Başlarken
permalink: /tr/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

[Hızlı başlangıç](/bluemux/tr/docs/quickstart/)'ta `npx bluemux@latest` çalıştırdıysanız ve bu yeterli olduysa işiniz bitti. Bu sayfa kalıcı bir kurulum, masaüstü uygulaması veya kaynaktan çalıştırma isteyenler için.

## Gereksinimler

- **macOS 13+ veya Linux** — Windows desteklenmez. WSL2 genelde çalışır ama test matrisimizin dışındadır.
- **[Node.js](https://nodejs.org) 20 veya üstü** — `node -v` ile kontrol edin.
- **[tmux](https://github.com/tmux/tmux)** — 3.0+ herhangi bir sürüm.

## Kurulum yöntemleri

### npx (kurulumsuz)

```bash
npx bluemux@latest
```

İlk çalıştırmada bluemux'ı indirir ve `~/.npm/_npx/` altına önbelleğe alır. Hızlıca denemek veya uzak bir makinede ad-hoc çalıştırmak için en uygunu. Her çalıştırmada en güncel sürüm kullanılır.

### Global kurulum

```bash
npm install -g bluemux
bluemux
```

pnpm ve yarn da aynı şekilde çalışır (`pnpm add -g bluemux` / `yarn global add bluemux`). Sonraki çalıştırmalar daha hızlı başlar çünkü çözümlemeye gerek kalmaz. Güncelleme: `npm update -g bluemux`.

İkili dosya kısa olsun diye `pmux` adıyla da kullanılabilir.

### macOS yerel uygulaması

[Releases](https://github.com/am-consultingai/bluemux/releases/latest) sayfasından en son `.dmg`'yi indirin — Apple Silicon ve Intel yapıları sağlanır. Otomatik güncelleme yerleşik.

Uygulama Node, tmux ve bluemux sunucusunu içerir; ayrıca şunları sağlar:

- Sunucu durumunu gösteren menü çubuğu simgesi
- Yerel bildirimler (Web Push'tan ayrı)
- Oturum açıldığında otomatik başlatma (**Ayarlar → Genel** içinden açılır)

### Kaynaktan çalıştırma

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

Geliştirme için (sıcak yeniden yükleme):

```bash
pnpm dev
```

## Port ve ortam değişkenleri

bluemux **28022** portunda dinler (mizah olsun diye web + ssh). `PORT` ile değiştirin:

```bash
PORT=9000 bluemux
```

Loglama `LOG_LEVEL` (varsayılan `info`) ve modül başına geçersiz kılma için `LOG_LEVELS` ile kontrol edilir:

```bash
LOG_LEVEL=debug bluemux
# yalnızca Claude hook modülünü debug et
LOG_LEVELS=hooks=debug bluemux
# birden fazla modülü aynı anda
LOG_LEVELS=hooks=debug,status=warn bluemux
```

Mevcut seviyeler: `trace` · `debug` · `info` · `warn` · `error` · `fatal`. `LOG_LEVELS`'ta listelenmeyen modüller `LOG_LEVEL`'a düşer.

Tam liste için [Portlar & ortam değişkenleri](/bluemux/tr/docs/ports-env-vars/) sayfasına bakın.

## Açılışta başlatma

{% call callout('tip', 'En kolay yol') %}
macOS uygulamasını kullanıyorsanız **Ayarlar → Genel → Oturum açıldığında başlat**'ı etkinleştirin. Yazılacak betik yok.
{% endcall %}

CLI kurulumu için launchd (macOS) veya systemd (Linux) ile sarmalayın. Asgari bir systemd birimi şöyle görünür:

```ini
# ~/.config/systemd/user/bluemux.service
[Unit]
Description=bluemux

[Service]
ExecStart=/usr/local/bin/bluemux
Restart=on-failure

[Install]
WantedBy=default.target
```

```bash
systemctl --user enable --now bluemux
```

## Güncelleme

| Yöntem | Komut |
|---|---|
| npx | otomatik (her çalıştırmada en güncel) |
| Global npm | `npm update -g bluemux` |
| macOS uygulaması | otomatik (açılışta günceller) |
| Kaynaktan | `git pull && pnpm install && pnpm start` |

## Kaldırma

```bash
npm uninstall -g bluemux          # veya pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # ayarları ve oturum verisini siler
```

Yerel uygulama olağan şekilde Çöp Kutusu'na sürüklenir. `~/.bluemux/` altında tam olarak ne saklandığı için [Veri dizini](/bluemux/tr/docs/data-directory/) sayfasına bakın.
