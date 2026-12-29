---
title: Güvenlik & kimlik doğrulama
description: bluemux'ın panelinizi nasıl koruduğu — scrypt-hashlenmiş parola, yalnızca yerel veri ve dış erişim için HTTPS.
eyebrow: Mobil & Uzaktan
permalink: /tr/docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux kendi-host'lanır ve makinenizde kalır. Dış sunucu yok, telemetri yok ve bulut hesabı yok. Aşağıdaki her şey, panelinizi gerçekte koruyan birkaç parçayı tarif eder.

## Parola kurulumu

bluemux'ı `localhost` üzerinden ilk kez açtığınızda, onboarding ekranı parola ile [bu bilgisayarda parolasız kullanım](#bu-bilgisayarda-parolasız-kullanım) arasında seçim yapmanızı sağlar. Diğer adreslerde her zaman parola ister. Bir parola seçtikten sonra:

- Parola **scrypt** ile hashlenir (rastgele 16-baytlık tuz, 64-baytlık türetilmiş anahtar).
- Hash, `~/.bluemux/config.json`'a `scrypt:{salt}:{hash}` olarak yazılır — düz metin asla saklanmaz.
- Ayrı bir `authSecret` (rastgele hex) üretilir ve yanına saklanır. bluemux, oturum açıldıktan sonra verilen oturum çerezini imzalamak için onu kullanır.

Sonraki ziyaretler bir oturum açma ekranı gösterir; saklanan hash'e karşı parolanızı `crypto.timingSafeEqual` ile doğrular.

{% call callout('note', 'Parola uzunluğu') %}
Asgari kısadır (4 karakter), böylece yalnızca-localhost kurulumları rahatsız edici olmasın. bluemux'ı bir tailnet'e — ya da başka bir yere — açıyorsanız daha güçlü bir şey seçin. Başarısız oturum açmalar süreç başına 15 dakikada 16 deneme ile sınırlandırılır.
{% endcall %}

## Bu bilgisayarda parolasız kullanım

bluemux'ı yalnızca çalıştığı bilgisayarda kullanıyorsanız parola olmadan da kullanabilirsiniz: ilk açılışta **Yalnızca bu bilgisayarda, şifresiz** seçeneğini seçin veya daha sonra **Ayarlar → Kimlik Doğrulama → Bu Bilgisayarda Şifre Yok** ayarını açın. Bundan sonra `localhost` veya `127.0.0.1` üzerinden açılan sayfalarda oturum kendiliğinden açılır.

- **Bu bilgisayarı kullanabilen herkes**, bilgisayarda oturum açmış diğer kullanıcılar dahil, bluemux'ı ve terminallerini açabilir.
- **Diğer cihazlar** için parola yine gerekir. Parola belirlemediyseniz bu cihazlar giremez ve siz belirleyene kadar bluemux ağa açılamaz. Zaten bir parolanız varsa korunur ve yalnızca diğer adreslerde sorulur.

{% call callout('warning', 'Tünel veya ters proxy ile kullanmayın') %}
Aynı bilgisayardaki bir tünel veya proxy üzerinden gelen istekler sizin istekleriniz gibi görünür. bluemux bunların çoğunu eklenen başlıklardan tanır ve parolayı sorar; ancak hiç başlık eklemeyen ve adres olarak `localhost` ileten bir tünel veya proxy herkesi içeri alır.
{% endcall %}

Örneğin `localhost`'a erişemediğiniz için dışarıda mı kaldınız? bluemux'ı bir kez, ortam değişkeni olarak `INIT_PASSWORD=<bir parola>` ile başlatın. Bir sonraki başlatmaya kadar bu parolayı kabul eder; böylece ayarlardan bir parola belirleyebilirsiniz. Başka bir cihazdan bağlanıyorsanız `HOST=tailscale` veya `HOST=lan` da ekleyin.

## Parolayı sıfırlama

Unuttunuz mu? Yalnızca host'a shell erişiminiz olması yeterli:

```bash
rm ~/.bluemux/config.json
```

bluemux'ı yeniden başlatın (`pnpm start`, `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` veya nasıl başlattıysanız) — onboarding ekranı yeniden gelir, böylece yeni bir parola seçebilirsiniz.

Bu, aynı dosyada saklanan diğer ayarları (tema, yerel, font boyutu, bildirim anahtarı, vb.) da siler. Çalışma alanlarınız ve sekmeleriniz `workspaces.json` ve `workspaces/` dizininde yaşar, dolayısıyla düzenler etkilenmez.

## Başka sitelerden gelen istekler

Aynı bilgisayarın başka bir portundaki bir sayfa bluemux'a istek gönderdiğinde tarayıcınız oturum çerezini de gönderir. Bu yüzden bluemux isteğin nereden geldiğini denetler: WebSocket'ler ve bir şeyi değiştiren her istek yalnızca bluemux'ın kendi sayfalarından kabul edilir. CLI ve hook'lar bunun yerine bir token kullanır.

Diğer siteler bluemux'u kendi sayfalarının içinde (çerçevede) de gösteremez.

Ters proxy, nginx'teki `$host` gibi, host'u portu olmadan iletirse yalnızca adlar karşılaştırılır ve aynı ad altındaki başka servisler bu denetimden geçebilir. `$http_host` kullanın.

Kurulum, tamamlanana kadar yalnızca bluemux'ı `localhost`, bir IP adresi veya bir `.ts.net` adı üzerinden açtığınızda çalışır. `INIT_PASSWORD` ile başlatılmış bir sunucuda ise o parolayla oturum açtıktan sonra her adreste çalışır.

## Terminalden açılan dosyalar

Terminalde yazanlara güvenilemez; bu yüzden <kbd>Ctrl</kbd> + tık yalnızca belirli bir listedeki dosya türlerini açar, çalıştırılabilecek her şey ise yalnızca klasöründe gösterilir. Web sayfaları (`html`) bu listededir ve betikleri, indirdiğiniz herhangi bir sayfanınkiler gibi tarayıcınızda çalışır. [Editör entegrasyonu](/bluemux/tr/docs/editor-integration/) sayfasına bakın.

## Dış erişim için HTTPS

Varsayılan bağlama `localhost`'tur ve düz HTTP üzerinden sunulur. Aynı makinede iyidir — ama bluemux'a başka bir cihazdan ulaştığınız anda HTTPS'te olmalısınız.

- **Tailscale Serve** önerilen yoldur: WireGuard şifrelemesi artı otomatik Let's Encrypt sertifikaları. [Tailscale erişimi](/bluemux/tr/docs/tailscale/) sayfasına bakın.
- **Ters proxy** (Nginx, Caddy, vb.) de işe yarar, yeter ki WebSocket `Upgrade` ve `Connection` başlıklarını ve özgün `Host` başlığını yönlendirin.

iOS Safari ayrıca PWA kurulumu ve Web Push kaydı için HTTPS gerektirir. [PWA kurulumu](/bluemux/tr/docs/pwa-setup/) ve [Web Push](/bluemux/tr/docs/web-push/) sayfalarına bakın.

## `~/.bluemux/` içinde ne yaşar

Her şey yereldir. Hassas dosyalardaki izinler `0600`'dır.

| Dosya | İçerdiği |
|---|---|
| `config.json` | scrypt parola hash'i, oturum gizli anahtarı, uygulama tercihleri |
| `workspaces.json` + `workspaces/` | çalışma alanı listesi ve çalışma alanı başına panel/sekme düzenleri |
| `vapid-keys.json` | Web Push VAPID anahtar çifti (otomatik üretilir) |
| `push-subscriptions.json` | cihaz başına push abonelikleri |
| `cli-token` | hook'lar/CLI'nın yerel sunucuyla konuşması için paylaşılan token |
| `pmux.lock` | tek-örnek kilidi (`pid`, `port`, `startedAt`, `procId`) |
| `logs/` | döner pino log dosyaları |

Tam envanter ve sıfırlama tablosu için repodaki [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md) doğruluk kaynağı listelemesine bakın.

## Telemetri yok

bluemux kendi başına dışarı istek yapmaz. Yaptığı tek ağ çağrısı şunlardır:

- Abone olduğunuz Web Push bildirimleri, OS push servisleri üzerinden gönderilir.
- Claude CLI'nin kendi yaptığı her şey — bu sizin ve Anthropic arasındadır, bluemux değil.

Kod ve oturum verileri makinenizden asla çıkmaz.

## Sıradaki adımlar

- **[Tailscale erişimi](/bluemux/tr/docs/tailscale/)** — dış HTTPS'e güvenli yol.
- **[PWA kurulumu](/bluemux/tr/docs/pwa-setup/)** — kimlik doğrulama hallolduğunda ana ekrana kurun.
- **[Web Push bildirimleri](/bluemux/tr/docs/web-push/)** — arka plan uyarıları.
