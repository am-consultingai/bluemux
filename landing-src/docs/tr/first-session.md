---
title: İlk oturum
description: Boş bir çalışma alanından çalışıp izlenebilen ilk Claude oturumunuza — panel için rehberli bir tur.
eyebrow: Başlarken
permalink: /tr/docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux çalışıyor (değilse [Hızlı başlangıç](/bluemux/tr/docs/quickstart/) sayfasına bakın). Bu sayfa arayüzün ne yaptığını anlatır, böylece ilk birkaç dakika daha az soyut hissettirir.

## Panel

`http://localhost:28022`'yi açtığınızda bir **çalışma alanına** düşersiniz. Çalışma alanını ilgili sekmelerin bir klasörü olarak düşünün — biri Claude ile kodladığınız proje, biri yazdığınız dokümanlar, biri ad-hoc shell işleri için.

Düzen:

- **Sol kenar çubuğu** — çalışma alanları ve oturumlar, Claude durum rozetleri, kullanım sınırı widget'ı, notlar, istatistikler
- **Ana alan** — geçerli çalışma alanındaki paneller; her panelin birden çok sekmesi olabilir
- **Üst çubuk** — çalışma alanı adı, bölme kontrolleri, ayarlar

Kenar çubuğunu istediğiniz zaman <kbd>⌘B</kbd> ile açıp kapatın. Kenar çubuğunda Çalışma alanı/Oturumlar modunu <kbd>⌘⇧B</kbd> ile değiştirin.

## Bir çalışma alanı oluşturun

İlk çalıştırma tek bir varsayılan çalışma alanı verir. Bir tane daha eklemek için:

1. Kenar çubuğundaki **+ Workspace** düğmesine tıklayın veya <kbd>⌘N</kbd>'ye basın.
2. Bir klasör seçin. Siz yazarken eşleşen klasörler listelenir; <kbd>Tab</kbd> adı terminaldeki gibi tamamlar, daha önce kullandığınız klasörler ise en üstte yer alır.
3. **Claude'u aç** (<kbd>Enter</kbd>) Claude'u orada başlatır; **Terminal aç** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>) düz bir shell açar.

Çalışma alanlarını kenar çubuğunda sürükleyerek yeniden sıralayıp adlandırabilirsiniz.

## İlk sekmenizi açın

Çalışma alanı bu tek sekmeyle açılır. <kbd>⌘T</kbd> veya sekme çubuğundaki **+** düğmesi ile yenilerini ekleyin.

Sekmede ne çalışacağını seçin:

- **Terminal** — boş bir shell. `vim`, `docker`, betikler için iyidir.
- **Claude** — `claude` zaten çalışır halde bir terminal.

{% call callout('tip', 'Kendiniz claude yazmanız da yeterli') %}
Bir Terminal sekmesinde `claude`'u kendiniz çalıştırırsanız bluemux fark eder ve durumunu aynı şekilde gösterir.
{% endcall %}

## Oturum durumunu okuyun

**Kenar çubuğunda** çalışma alanınıza bakın. Kaç oturumun sizi beklediğini, çalıştığını veya bittiğini yazar. Her sekmede şunlardan biri görünür:

| Durum | Anlamı |
|---|---|
| **Boşta** (nokta yok; kenar çubuğunda gri halka) | Claude girdinizi bekliyor. |
| **Meşgul** (spinner) | Claude çalışıyor — dosya okuyor, araç çalıştırıyor. |
| **Girdi gerekiyor** (sarı) | Claude izin istemine takıldı veya soru sordu. |
| **İnceleme** (mor) | İş bitti, Claude durdu; kontrol etmeniz gereken bir şey var. |

Geçişler neredeyse anlıktır. Bunun nasıl tespit edildiği için [Oturum durumu](/bluemux/tr/docs/session-status/) sayfasına bakın.

## Bir izin istemine yanıt verin

Claude bir aracı çalıştırmak veya dosya düzenlemek istediğinde, sekme ve çalışma alanı sarıya döner. Bildirimleri açtıysanız ve bluemux hiçbir ekranda açık değilse telefonunuz haber verir. Claude'un terminalinde sayı tuşlarıyla yanıtlayın. Daha fazlası için [İzin istemleri](/bluemux/tr/docs/permission-prompts/) sayfasına bakın.

## Bölün ve geçiş yapın

Bir sekme çalışmaya başladığında şunları deneyin:

- <kbd>⌘D</kbd> — geçerli paneli sağa böl
- <kbd>⌘⇧D</kbd> — aşağı böl
- <kbd>⌘⌥←/→/↑/↓</kbd> — bölmeler arasında odağı taşı
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — önceki / sonraki sekme

Tam liste [Klavye kısayolları](/bluemux/tr/docs/keyboard-shortcuts/) sayfasında.

## Kaydet ve geri yükle

Tarayıcıyı kapatın. Sekmeleriniz hiçbir yere gitmiyor — tmux onları sunucuda açık tutar. Bir saat (veya bir hafta) sonra yenileyin; bluemux bölme oranları ve çalışma dizinleri dahil tam düzeni geri yükler.

Sunucu yeniden başlatması bile geri kazanılabilir: yeniden başlangıçta bluemux kayıtlı düzeni `~/.bluemux/workspaces.json`'dan okur, shell'leri doğru dizinlerde tekrar başlatır ve açık olan Claude konuşmalarından hangilerinin geri yükleneceğini sorar.

## Telefonunuzdan erişin

Çalıştırın:

```bash
tailscale serve --bg 28022
```

Telefonunuzda `https://<machine>.<tailnet>.ts.net` adresini açın, **Paylaş → Ana Ekrana Ekle**'ye dokunun ve bildirim iznini verin. Sekme kapalıyken bile **girdi gerekiyor** ve **inceleme** durumları için push uyarıları alırsınız.

Tam yürüyüş: [PWA kurulumu](/bluemux/tr/docs/pwa-setup/) · [Web Push](/bluemux/tr/docs/web-push/) · [Tailscale](/bluemux/tr/docs/tailscale/).

## Sıradaki adımlar

- **[Klavye kısayolları](/bluemux/tr/docs/keyboard-shortcuts/)** — tüm bağlamalar tek tabloda.
- **[Tarayıcı desteği](/bluemux/tr/docs/browser-support/)** — uyumluluk matrisi, özellikle iOS Safari 16.4+.
- Kenar çubuğunu keşfedin: AI günlük raporu için **Notlar** (<kbd>⌘⇧E</kbd>), kullanım analizi için **İstatistik** (<kbd>⌘⇧U</kbd>).
