---
title: İzin istemleri
description: Claude Code veya Codex izninizi beklediğinde bluemux bunu her cihazınızda bildirir; böylece hiçbir görev fark edilmeden takılıp kalmaz.
eyebrow: Claude Code & Codex
permalink: /tr/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code ve Codex, örneğin bir komut çalıştırmak veya bir dosyaya yazmak için izninize ihtiyaç duyduklarında durup bekler. bluemux bunu fark etmenizi sağlar.

## Nasıl haberdar olursunuz

- Sekme ve çalışma alanı **girdi gerekiyor** durumuna (sarı) geçer, çalışma alanında "1 sizi bekliyor" yazar.
- Bildirimler açıksa, tarayıcı kapalı olsa bile cihazlarınıza push gelir. Dokunduğunuzda bekleyen sekme açılır. bluemux herhangi bir cihazda önünüzde açıkken push gönderilmez.

## Claude'u yanıtlama

Claude kendi terminalinde sorar, siz de orada yanıtlarsınız: sayı tuşlarıyla ya da ok tuşları ve <kbd>Enter</kbd> ile. Telefonda terminalin altındaki tuş çubuğunu kullanın.

Yanıtladıktan sonra durum kendiliğinden **meşgul**'e döner.

## Codex'i yanıtlama

Codex sekmesinde istem, sohbet görünümünde belirir. Yanıtlamak için bir seçeneğe tıklayın. Seçenekler okunamazsa sekmeyi **Terminal**'e geçirin ve orada yanıtlayın.

{% call callout('tip', 'Telefonunuzdan onaylayın') %}
Masanızdan uzaktayken push almak ve yanıtlamak için [Tailscale + PWA](/bluemux/tr/docs/quickstart/) kurun.
{% endcall %}

## Sıradaki adımlar

- **[Oturum durumu](/bluemux/tr/docs/session-status/)** — **girdi gerekiyor** durumunun anlamı ve nasıl tespit edildiği.
- **[Web Push bildirimleri](/bluemux/tr/docs/web-push/)** — her cihaz için uyarıları açın.
- **[Tarayıcı desteği](/bluemux/tr/docs/browser-support/)** — Web Push gereksinimleri (özellikle iOS Safari 16.4+).
