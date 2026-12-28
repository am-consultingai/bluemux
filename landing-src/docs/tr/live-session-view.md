---
title: Canlı oturum görünümü
description: Claude, canlı durumuyla bir terminal sekmesinde çalışır; Codex sekmeleri buna mesajları, araç çağrılarını ve istemleri olaylar olarak düzenleyen bir sohbet görünümü ekler.
eyebrow: Claude Code & Codex
permalink: /tr/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude da Codex de sunucuda tmux içinde çalışır. Tarayıcıda gördükleriniz ise farklıdır.

## Claude

Claude, normal bir terminal sekmesinde kendi arayüzüyle çalışır. bluemux, bir terminalin gösteremediklerini ekler: sekmede ve çalışma alanında [durum](/bluemux/tr/docs/session-status/), Claude bitirdiğinde veya size ihtiyaç duyduğunda da bir bildirim.

Claude'u yeni sekme menüsünden başlatmanız ile bir shell'de `claude` yazmanız arasında fark yoktur.

## Codex sekmeleri

Codex sekmesi, ham terminalin yerine aynı oturumun sohbet görünümünü koyar:

| Tür | Gösterdiği |
|---|---|
| **Kullanıcı mesajı** | Sohbet baloncuğu olarak prompt'unuz. |
| **Asistan mesajı** | Markdown olarak işlenen yanıt. |
| **Araç çağrısı** | Araç adı, anahtar argümanlar ve yanıt. |
| **İzin istemi** | Codex'in sunduğu seçenekler; tek tıkla yanıtlarsınız. |

Codex yazdıkça yeni girişler belirir. En alttaysanız görünüm kendiliğinden kayar, yukarı kaydırdığınızda yerinde kalır; eski girişler talep üzerine yüklenir.

Terminal hâlâ orada: masaüstünde sohbetin altında durur, mod menüsünden sekmeyi **Terminal**'e geçirebilirsiniz. Geçiş yapmak hiçbir şeyi yeniden başlatmaz.

{% call callout('tip', 'Girdiye atla') %}
<kbd>⌘I</kbd> ile alttaki girdi çubuğuna odaklanın. Codex'i kesmek için çubuktaki durdurma düğmesine tıklayın.
{% endcall %}

## Sıradaki adımlar

- **[İzin istemleri](/bluemux/tr/docs/permission-prompts/)** — nasıl haberdar olduğunuz ve nerede yanıtladığınız.
- **[Oturum durumu](/bluemux/tr/docs/session-status/)** — durumun nereden geldiği.
- **[Hızlı promptlar & ekler](/bluemux/tr/docs/quick-prompts-attachments/)** — girdi çubuğunun yapabilecekleri.
