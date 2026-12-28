---
title: Oturum durumu
description: bluemux'ın, Claude veya Codex'in çalıştığını, sizi beklediğini ya da bitirdiğini nasıl anladığı.
eyebrow: Claude Code & Codex
permalink: /tr/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude çalışan her sekme ve her Codex sekmesi, ne yaptığını bir bakışta gösterir; çalışma alanı da bunları toplar: "1 sizi bekliyor", "2 çalışıyor", "1 bitti". Bu sayfa, bu durumların nereden geldiğini anlatır.

## Dört durum

| Durum | Gösterge | Anlamı |
|---|---|---|
| **Boşta** | sekmede yok, kenar çubuğunda gri halka | Claude bir sonraki prompt'unuzu bekliyor. |
| **Meşgul** | spinner | Claude işliyor — okuyor, düzenliyor, araç çalıştırıyor. |
| **Girdi gerekiyor** | sarı nabız | Bir izin istemi veya soru sizi bekliyor. |
| **İnceleme** | mor nabız | Claude bitirdi, kontrol etmeniz gereken bir şey var. |

Beşinci bir değer, **bilinmiyor**, sunucu yeniden başlatıldığında `busy` olan sekmeler için kısaca görünür. bluemux oturumu yeniden doğrulayabildiğinde kendiliğinden çözülür.

## Durumlar nereden gelir

**Claude**, çalışan her oturum için `~/.claude/sessions/` altına küçük bir dosya yazar; dosyada durumu ve çalıştığı terminal bulunur. bluemux bu dosyaları okur, bu yüzden Claude'u bluemux'tan başlatmanız ile `claude` komutunu kendiniz yazmanız arasında fark yoktur. Orada durum bildirmeyen eski Claude sürümleri bunun yerine hook'larla izlenir; hook'lar ise yalnızca bluemux'tan başlatılan Claude'da bulunur.

**Codex**, bluemux'ın onu başlatırken eklediği hook'lar üzerinden durumunu bildirir.

"İnceleme", Claude'un veya Codex'in gerçekten yanıt verdiği anlamına gelir. <kbd>Esc</kbd>'ye basarsanız veya yanıtı olmayan bir komut çalıştırırsanız sekme bildirim göndermeden boşta durumuna döner.

Her 30–60 saniyede bir yapılan daha yavaş bir kontrol, kaçırılan değişiklikleri düzeltir ve süreci sonlandırılmış oturumları fark eder.

## Sunucu yeniden başlatıldıktan sonra

bluemux kapalıyken biten bir oturum **inceleme** olarak görünür. Bu arada olanlar için push gönderilmez; yalnızca *yeni* olaylar için bildirim alırsınız.

## Durumun göründüğü yerler

- Kenar çubuğundaki çalışma alanı, yazıyla; bir şey sizi beklerken sarı vurgulanır, o an açık olan çalışma alanı hariç
- Her sekmedeki nokta
- Çan simgesi sayıları ve bildirim sayfası
- Tarayıcı sekme başlığı (dikkat öğelerini sayar)
- `needs-input` ve `ready-for-review` için Web Push ve masaüstü bildirimleri

## Claude'un bağlamı ne kadar dolu

Bir sekmedeki `312K` gibi bir sayı, Claude'un bağlamında kaç token olduğunu gösterir. Sayı %10'dan itibaren görünür, bağlamın yarısı dolunca sarıya, %80'de kırmızıya döner. Çalışma alanı, içindeki Claude'lardan bağlamı en dolu olanı gösterir, örneğin `312K / 1M`.

Ayrıntılar için fareyle sekmedeki sayının üzerine gelin: bağlamı ve oturumun şimdiye kadar ne kullandığını görürsünüz (**giriş**, önbelleğe yazılanlar dahil yeni girdidir; **önbellek**, önbellekten yeniden okunan girdidir). Bağlam sıkıştırıldıktan sonra sayı, Claude'un bir sonraki yanıtına kadar görünmez. Telefonda, sekme listesindeki sayıya dokunun.

Bağlamı `/autocompact` ile (ya da `~/.claude/settings.json` içinde `autoCompactWindow` ile) sınırladıysanız renkler ve yüzde bu sınıra göre hesaplanır. bluemux, başka bir yerde, örneğin bir ortam değişkeninde ayarlanan sınırı görmez. Claude bağlam penceresinin boyutunu bildirmezse bluemux modeli esas alır.

Sayıları **Ayarlar → Ajan → Bağlam boyutunu göster** bölümünden kapatabilirsiniz.

## Sıradaki adımlar

- **[İzin istemleri](/bluemux/tr/docs/permission-prompts/)** — bir oturum sizi beklediğinde ne yapmalı.
- **[Canlı oturum görünümü](/bluemux/tr/docs/live-session-view/)** — Claude ve Codex'in bir sekmede nasıl göründüğü.
- **[İlk oturum](/bluemux/tr/docs/first-session/)** — bağlam içinde panel turu.
