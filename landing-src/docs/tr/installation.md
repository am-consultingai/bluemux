---
title: Kurulum
description: Kurulum seçenekleri — npx, global, macOS yerel uygulaması veya kaynaktan çalıştırma.
eyebrow: Başlarken
permalink: /tr/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

[Hızlı başlangıç](/bluemux/tr/docs/quickstart/)'ta `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` çalıştırdıysanız ve bu yeterli olduysa işiniz bitti. Bu sayfa kalıcı bir kurulum, masaüstü uygulaması veya kaynaktan çalıştırma isteyenler için.

## Gereksinimler

- **macOS 13+ veya Linux** — Windows desteklenmez. WSL2 genelde çalışır ama test matrisimizin dışındadır.
- **[Node.js](https://nodejs.org) 20 veya üstü** — `node -v` ile kontrol edin.
- **[tmux](https://github.com/tmux/tmux)** — 3.0+ herhangi bir sürüm.

## Kurulum yöntemleri

### npx (kurulumsuz)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

İlk çalıştırmada bluemux'ı indirir ve `~/.npm/_npx/` altına önbelleğe alır. Hızlıca denemek veya uzak bir makinede ad-hoc çalıştırmak için en uygunu. Her çalıştırmada en güncel sürüm kullanılır.

### Global kurulum

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm ve yarn da aynı şekilde çalışır (`pnpm add -g bluemux` / `yarn global add bluemux`). Sonraki çalıştırmalar daha hızlı başlar çünkü çözümlemeye gerek kalmaz. Güncelleme: `cd ~/bluemux && git pull && ./setup.sh`.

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

systemd kullanan Linux'ta ve WSL'de tek bir komut yeterlidir. Global kurulum gerekir, `npx` ile olmaz. Deponun yerel bir kopyasında önce `pnpm build` çalıştırın ve `bluemux` yerine `node bin/bluemux.js` kullanın:

```bash
bluemux service install
```

Bundan sonra bluemux bilgisayarla birlikte başlar ve oturumu kapattığınızda da çalışmaya devam eder. Komutu çalıştırırken `PORT` ve `HOST` ayarlıysa bu değerler kaydedilir. Servisi yeniden başlatmak veya durdurmak terminallerinizi kapatmaz.

WSL'de komut ayrıca Windows'un Başlangıç klasörüne `bluemux-<dağıtım>.vbs` adlı küçük bir betik koyar. Bu betik, Windows'ta oturum açtığınızda WSL'yi arka planda açar; çünkü WSL kendiliğinden başlamaz ve açık kalmaz.

| Komut | Ne yapar |
|---|---|
| `bluemux service status` | Servisin kurulu olup olmadığını ve çalışıp çalışmadığını gösterir |
| `bluemux service uninstall` | Kurulumu geri alır; terminaller ve veriler kalır |
| `systemctl --user restart bluemux` | bluemux'u yeniden başlatır |

bluemux'u güncelledikten veya başka bir Node.js sürümüne geçtikten sonra `bluemux service install` komutunu yeniden çalıştırın. Komut bluemux'u yeniden başlatır ve kayıtlı `PORT` ve `HOST` değerlerini korur. `wsl --shutdown` sonrasında Başlangıç klasöründeki betiği açın veya Windows'ta yeniden oturum açın.

macOS'ta uygulama olmadan `bluemux`'u launchd ile sarmalayın.

## Güncelleme

| Yöntem | Komut |
|---|---|
| npx | otomatik (her çalıştırmada en güncel) |
| Global npm | `cd ~/bluemux && git pull && ./setup.sh` |
| macOS uygulaması | otomatik (açılışta günceller) |
| Kaynaktan | `git pull && pnpm install && pnpm start` |

## Kaldırma

```bash
bluemux service uninstall         # bilgisayarla birlikte başlıyorsa
npm uninstall -g bluemux          # veya pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # ayarları ve oturum verisini siler
```

Yerel uygulama olağan şekilde Çöp Kutusu'na sürüklenir. `~/.bluemux/` altında tam olarak ne saklandığı için [Veri dizini](/bluemux/tr/docs/data-directory/) sayfasına bakın.
