---
title: Hızlı promptlar & ekler
description: Kayıtlı bir prompt kütüphanesi, sürükle-bırak görüntüler, dosya ekleri ve yeniden kullanılabilir bir mesaj geçmişi — hepsi Codex sekmelerinin girdi çubuğundan.
eyebrow: Codex
permalink: /tr/docs/quick-prompts-attachments/index.html
---
{% from "docs/callouts.njk" import callout %}

Bu sayfa **Codex sekmeleri** hakkındadır. Claude bir terminal sekmesinde çalışır ve kendi girdi alanı vardır; masaüstünde görüntüleri doğrudan o terminalin üzerine bırakabilirsiniz.

Sohbet görünümünün altındaki girdi çubuğu bir textarea'dan fazlasıdır. Kayıtlı promptlar, ekler ve mesaj geçmişinin yaşadığı yerdir — böylece günde on kez yazdığınız şeyler size günde on yazma maliyetinden kurtulur.

## Hızlı promptlar

Hızlı promptlar `~/.bluemux/quick-prompts.json`'da saklanan kısa, adlandırılmış girişlerdir. Girdi çubuğunun altında çipler olarak görünürler — tek tıkla prompt girdiye eklenir, göndermeye hazır olur.

Kutudan iki yerleşik gelir ve istediğiniz zaman devre dışı bırakılabilir:

- **Commit**
- **Simplify**

**Ayarlar → Hızlı Komutlar**'dan kendinizinkini ekleyin:

1. **Komut Ekle**'ye tıklayın.
2. Bir ad (çip etiketi) ve gövde (eklenecek metin) verin.
3. Yeniden sıralamak için sürükleyin. Silmeden gizlemek için kapatın.

Gövdeye yazdığınız her şey olduğu gibi eklenir — çok satırlı promptlar veya "Editörde açık dosyayı açıkla ve bir iyileştirme öner" gibi şablonlanmış istekler dahil.

## Görüntüleri sürükle-bırak

Bir görüntü dosyasını (PNG, JPG, WebP, vb.) girdi çubuğunun herhangi bir yerine bırakarak ekleyin. bluemux dosyayı sunucuda geçici bir yola yükler ve prompt'unuza otomatik bir referans ekler.

Ayrıca şunları yapabilirsiniz:

- Panodan doğrudan bir görüntü **yapıştırın**
- Dosya iletişim kutusundan seçmek için **ataşı tıklayın**
- Mesaj başına **20 dosyaya kadar** ekleyin

Ekler beklerken girdinin üstünde bir küçük resim şeridi belirir. Her küçük resmin göndermeden önce kaldırmak için bir X'i vardır.

## Diğer dosya ekleri

Aynı ataş, görüntü olmayan dosyalar için de çalışır — markdown, JSON, CSV, kaynak dosyalar, her şey. bluemux onları geçici bir dizine koyar ve Codex'in istek kapsamında okuyabilmesi için yolu ekler.

Bu, başka bir makineden yapıştırılan bir yığın izi veya farklı bir projeden bir yapılandırma dosyası gibi Codex'in kendisinin ulaşamadığı şeyleri paylaşmanın en kolay yoludur.

## Mobil dostu

Ekler ve ataş, telefonlarda tam boyuttadır. iOS paylaşım sayfasından bir ekran görüntüsü bırakın veya kamera düğmesini (Android) kullanarak doğrudan kameraya bir fotoğraf ekleyin.

Girdi çubuğu dar ekranlar için yeniden akar — çipler yatay bir kaydırıcı olur, textarea kaydırma öncesi beş satıra kadar büyür.

## Mesaj geçmişi

Bir çalışma alanında gönderdiğiniz her prompt çalışma alanı başına geçmişte tutulur. Birini yeniden kullanmak için aranabilir bir liste olan **Mesaj Geçmişi** seçicisini açın.

Eski girdiler seçiciden silinebilir. Geçmiş diğer çalışma alanı verileriyle birlikte `~/.bluemux/` altında saklanır, makineden hiç çıkmaz.

## Klavye

| Tuş | Eylem |
|---|---|
| <kbd>⌘I</kbd> | Oturum görünümünün herhangi bir yerinden girdiye odaklan |
| <kbd>Enter</kbd> | Gönder |
| <kbd>⇧Enter</kbd> | Yeni satır ekle |
| <kbd>Esc</kbd> | Girdi çubuğundan çık ve terminale odaklan |

## Sıradaki adımlar

- **[Canlı oturum görünümü](/bluemux/tr/docs/live-session-view/)** — promptlarınızın ve yanıtların göründüğü yer.
- **[Klavye kısayolları](/bluemux/tr/docs/keyboard-shortcuts/)** — tam bağlama tablosu.
- **[İzin istemleri](/bluemux/tr/docs/permission-prompts/)** — onay gerektiren bir istek gönderdikten sonra olanlar.
