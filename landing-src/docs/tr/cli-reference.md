---
title: CLI referansı
description: bluemux ve pmux ikili dosyalarının her alt komutu ve bayrağı.
eyebrow: Referans
permalink: /tr/docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

`bluemux`, ikili dosyayı kullanmanın iki yolunu sunar: bir sunucu başlatıcısı olarak (`bluemux` / `bluemux start`) ve çalışan bir sunucuyla konuşan bir HTTP API sarmalayıcısı olarak (`bluemux <subcommand>`). Kısa kısayol `pmux` aynıdır.

## İki rol, tek ikili

| Form | Yaptığı |
|---|---|
| `bluemux` | Sunucuyu başlat. `bluemux start` ile aynı. |
| `bluemux <subcommand>` | Çalışan bir sunucunun CLI HTTP API'siyle konuş. |
| `pmux ...` | `bluemux ...` için kısayol. |

`bin/bluemux.js`'deki dağıtıcı ilk argümanı ayırır: bilinen alt komutlar `bin/cli.js`'e gider, başka her şey (veya argüman yok) sunucuyu başlatır.

## Sunucuyu başlatma

```bash
bluemux              # varsayılan
bluemux start        # aynı şey, açık
PORT=9000 bluemux    # özel port
HOST=all bluemux     # her yere bağla
```

Tam env yüzeyi için [Portlar & ortam değişkenleri](/bluemux/tr/docs/ports-env-vars/) sayfasına bakın.

Sunucu bağlandığı URL'leri, modu ve auth durumunu yazdırır:

```
  ⚡ bluemux  v0.x.x
  ➜  Available on:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Mode:   production
  ➜  Auth:   configured
```

`28022` zaten kullanımdaysa sunucu bir hatayla kapanır.

## Alt komutlar

`service` dışındaki tüm alt komutlar çalışan bir sunucu gerektirir. Portu `~/.bluemux/port`'tan ve auth tokenini `~/.bluemux/cli-token`'dan okurlar; ikisi de sunucu başlangıcında otomatik yazılır.

| Komut | Amaç |
|---|---|
| `bluemux workspaces` | Çalışma alanlarını listele |
| `bluemux tab list [-w WS]` | Sekmeleri listele (isteğe bağlı bir çalışma alanı kapsamına alınmış) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | Yeni bir sekme oluştur |
| `bluemux tab send -w WS TAB_ID CONTENT...` | Bir sekmeye girdi gönder |
| `bluemux tab status -w WS TAB_ID` | Bir sekmenin durumunu incele |
| `bluemux tab result -w WS TAB_ID` | Sekme panelinin geçerli içeriğini yakala |
| `bluemux tab close -w WS TAB_ID` | Sekmeyi kapat |
| `bluemux tab browser ...` | Bir `web-browser` sekmesini sür (yalnızca Electron) |
| `bluemux api-guide` | Tam HTTP API referansını yazdır |
| `bluemux service install \| uninstall \| status` | [bluemux'u bilgisayarla birlikte başlat](/bluemux/tr/docs/installation/#açılışta-başlatma) (systemd kullanan Linux, WSL) |
| `bluemux help` | Kullanımı göster |

Belirtilmedikçe çıktı JSON'dur. `--workspace` ve `-w` birbirinin yerine kullanılabilir.

### `tab create` panel türleri

`-t` / `--type` bayrağı panel türünü seçer. Geçerli değerler:

| Değer | Panel |
|---|---|
| `terminal` | Düz shell |
| `claude-code` | `claude` zaten çalışır durumda olan terminal sekmesi |
| `codex-cli` | Codex sekmesi |
| `agent-sessions` | Son Claude ve Codex oturumlarının listesi |
| `web-browser` | Gömülü tarayıcı (yalnızca Electron) |
| `diff` | Git diff paneli |

`-t` olmadan, düz bir terminal alırsınız.

### `tab browser` alt komutları

Bunlar yalnızca sekmenin panel türü `web-browser` olduğunda ve yalnızca macOS Electron uygulamasında çalışır — köprü aksi halde 503 döndürür.

| Alt komut | Döndürdüğü |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | Geçerli URL + sayfa başlığı |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG. `-o` ile diske kaydeder; onsuz base64 döner. `--full` tam sayfayı yakalar. |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | Son console girişleri (halka tampon, 500 girdi) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | Son network girişleri; `--request ID` bir gövde alır |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | Bir JS ifadesi değerlendir ve sonucu serileştir |

## Örnekler

```bash
# Çalışma alanınızı bulun
bluemux workspaces

# ws-MMKl07 çalışma alanının yeni bir sekmesinde Claude'u başlatın
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# Ona bir prompt gönderin (TAB_ID `tab list`'ten gelir)
bluemux tab send -w ws-MMKl07 tb-abc "Refactor src/lib/auth.ts to remove the cookie path"

# Durumunu izleyin
bluemux tab status -w ws-MMKl07 tb-abc

# Paneli yakalayın
bluemux tab result -w ws-MMKl07 tb-abc

# Bir web-browser sekmesini tam sayfa ekran görüntüsü
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## Kimlik doğrulama

Her alt komut `x-pmux-token: $(cat ~/.bluemux/cli-token)` gönderir ve sunucu tarafında `timingSafeEqual` ile doğrulanır. `~/.bluemux/cli-token` dosyası ilk sunucu başlangıcında `randomBytes(32)` ile üretilir ve `0600` modunda saklanır.

CLI'yı `~/.bluemux/`'u göremeyen başka bir shell veya betikten sürmeniz gerekirse, env değişkenlerini kullanın:

| Değişken | Varsayılan | Etki |
|---|---|---|
| `PMUX_PORT` | `~/.bluemux/port`'un içeriği | CLI'nın konuştuğu port |
| `PMUX_TOKEN` | `~/.bluemux/cli-token`'ın içeriği | `x-pmux-token` olarak gönderilen Bearer token |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
CLI tokeni tam sunucu erişimi verir. Onu bir parola gibi ele alın. Sohbete yapıştırmayın, commit etmeyin veya bir build env değişkeni olarak açmayın. `~/.bluemux/cli-token`'ı silip sunucuyu yeniden başlatarak döndürün.
{% endcall %}

## update-notifier

`bluemux` her açılışta npm'i daha yeni bir sürüm için kontrol eder (`update-notifier` ile) ve varsa bir banner yazdırır. `NO_UPDATE_NOTIFIER=1` veya [standart `update-notifier` opt-out'larından](https://github.com/yeoman/update-notifier#user-settings) herhangi biri ile devre dışı bırakın.

## Tam HTTP API

`bluemux api-guide`, her `/api/cli/*` uç noktası için istek gövdeleri ve yanıt biçimleri dahil tam HTTP API referansını yazdırır — bluemux'ı doğrudan `curl` veya başka bir runtime'dan sürmek istediğinizde yararlıdır.

## Sıradaki adımlar

- **[Portlar & ortam değişkenleri](/bluemux/tr/docs/ports-env-vars/)** — daha geniş env yüzeyinde `PMUX_PORT` / `PMUX_TOKEN`.
- **[Mimari](/bluemux/tr/docs/architecture/)** — CLI'nın gerçekte ne ile konuştuğu.
- **[Sorun giderme](/bluemux/tr/docs/troubleshooting/)** — CLI "sunucu çalışıyor mu?" dediğinde.
