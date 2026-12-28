---
title: Düzenleri kaydet & geri yükle
description: Sunucu yeniden başlatmasının ardından bile sekmelerinizin tam bıraktığınız yerde geri gelmesinin nedeni.
eyebrow: Çalışma alanları & Terminal
permalink: /tr/docs/save-restore/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux, tarayıcıdaki bir sekmeyi kapatmanın bir oturumu bitirmemesi gerektiği fikri etrafında kuruludur. İki parça birlikte çalışır: tmux shell'leri çalışır halde tutar ve `~/.bluemux/workspaces.json` düzeni hatırlar.

## Neler kalıcı olur

Bir çalışma alanında görebileceğiniz her şey:

- Sekmeler ve sıraları
- Panel bölmeleri ve oranları
- Her sekmenin ne gösterdiği — Terminal, Codex, Diff, Web tarayıcı
- Her shell'in çalışma dizini
- Çalışma alanı grupları, isimler ve sıra

`workspaces.json` her düzen değişikliğinde işlemsel olarak güncellenir, bu nedenle dosya her zaman geçerli durumu yansıtır. Disk üzerindeki dosya haritası için [Veri dizini](/bluemux/tr/docs/data-directory/) sayfasına bakın.

## Tarayıcıyı kapatma

Sekmeyi kapatın, yenileyin veya dizüstünüzü kapatın. Hiçbiri oturumları sonlandırmaz.

Her shell, kendine ait `purple` soketinde bir tmux oturumunda yaşar — kişisel `~/.tmux.conf`'unuzdan tamamen yalıtılmıştır. Bir saat sonra `http://localhost:28022`'yi tekrar açın; WebSocket aynı tmux oturumuna geri bağlanır, kaydırma tamponunu yeniden oynatır ve canlı PTY'yi xterm.js'e geri verir.

Bir şey geri yüklemiyorsunuz; yeniden bağlanıyorsunuz.

{% call callout('tip', 'Mobilde de geçerli') %}
Aynı şey telefonunuzda da geçerli. PWA'yı kapatın, cihazı kilitleyin, yarın geri dönün — panel her şey yerinde olacak şekilde yeniden bağlanır.
{% endcall %}

## Sunucu yeniden başlatmasından sonra kurtarma

Yeniden başlatma tmux süreçlerini sonlandırır — sonuçta sıradan OS süreçleri. bluemux bunu bir sonraki başlangıçta halleder:

1. **Düzeni oku** — `workspaces.json` her çalışma alanını, paneli ve sekmeyi tanımlar.
2. **Claude konuşmalarını sor** — bluemux'u açtığınızda *Önceki oturum geri yüklensin mi?* penceresi, ister menüden ister `claude` yazarak başlatmış olun, açık olan Claude konuşmalarını listeler. Hepsini veya bazılarını geri yükleyin; her biri kendi klasöründe ve sekmesinde `claude --resume {sessionId}` ile devam eder.
3. **Terminalleri yeniden oluştur** — sade bir terminal, sekmesini açtığınızda kayıtlı çalışma dizininde yeniden başlar.

**Şimdi değil** seçeneğini seçerseniz hiçbir şey kaybolmaz: bu sekmelerin her biri **Konuşmayı geri yükle** seçeneğini kendisi sunar ve soru bir sonraki başlangıçta tekrar gelir. **Bunları geri yükleme** seçeneği bu konuşmaları unutur; oturum listesinde kalmaya devam ederler. Yeniden başlatmadan önce çıktığınız bir konuşma listelenmez.

**Ayarlar → Ajan → Yeniden başlatma sonrası konuşmalar** bölümünde, hepsinin sorulmadan yeniden açılmasını veya hiçbirinin açılmamasını da seçebilirsiniz.

Claude, bluemux'un kendi seçenekleriyle geri yüklenir. Başka bir model gibi kendi yazdığınız seçenekler hatırlanmaz.

## Geri gelmeyen şeyler

Birkaç şey kalıcılaştırılamaz:

- **Bellekteki shell durumu** — ayarladığınız ortam değişkenleri, arka plan işleri, düşünce ortasında REPL'ler.
- **`claude` dışındaki ön plan süreçleri** — `vim` arabellekleri, `htop`, `docker logs -f`. Shell aynı dizinde geri döner; süreç dönmez.

Bu standart tmux sözleşmesidir: shell hayatta kalır, içindeki süreçler her zaman değil.

## Manuel kontrol

Normalde bunlara dokunmaya gerek yoktur ama meraklılar için:

- tmux soketi `purple` adındadır. `tmux -L bluemux ls` ile inceleyin.
- Oturumlar `pt-{workspaceId}-{paneId}-{tabId}` olarak adlandırılır.
- bluemux çalışırken `workspaces.json`'u düzenlemek güvenli değildir — sunucu onu açık tutar ve üzerine yazar.

Daha derin hikaye için (ikili protokol, geri basınç, JSONL izleme) açılış sayfasındaki [Nasıl çalışır](/bluemux/#how) bölümüne bakın.

## Sıradaki adımlar

- **[Çalışma alanları & gruplar](/bluemux/tr/docs/workspaces-groups/)** — çalışma alanı başına neler kaydedilir.
- **[Sekmeler & paneller](/bluemux/tr/docs/tabs-panes/)** — sekme başına neler kaydedilir.
- **[Tarayıcı desteği](/bluemux/tr/docs/browser-support/)** — mobil arka plan sekmeleri ve yeniden bağlanmalarla ilgili bilinen tuhaflıklar.
