---
name: mobil-tasarim
description: Use when building, restyling or reviewing a phone screen in a web or PWA app - tabs, cards, sliders, live values, simulators, sheets, forms - or when a user says a tap is not felt, a transition is bad, text jumps while values change, a slider sticks, or a screen looks crowded. Mobil tasarım, dokunuş, geçiş, kaydırıcı, takılma, yerleşim kayması.
---

# Mobil tasarım

Bir ekran, ölçüldüğünde iyidir. Yaz, `olc.mjs` ile ölç, kalan kuralı düzelt, ekran görüntüsüne bak.

## Sıra

1. **Eylem:** Ekranın tek ana eylemini bir cümleyle yaz. Dolgulu düğme yalnız onundur.
2. **Yer ayır:** Değişen her metin ve değer için yer ayır (aşağıdaki kalıp).
3. **Durumlar:** Her dokunulan öğeye beş durum yaz: normal, basılı, seçili, kapalı, odak.
4. **Ölç:** `node .claude/skills/mobil-tasarim/olc.mjs sayfa.html` (`#adres`, `--koyu`, `--css=".kapsam"`, `--once="js"` verilebilir). Araç yalnız açık paneli görür: her sekme için `--once="document.querySelector('#sekme2').click()"` ile yeniden çalıştır. Bütün kurallar geçene kadar düzelt.
5. **Bak:** 390 ve 320 px, açık ve koyu temada ekran görüntüsünü aç ve incele. Ölçüm hiyerarşiyi, metni ve birkaç kaydırıcının birlikte uçta olduğu durumu göremez; uçları elle dene.

## Değer değişince yerinde kalan yerleşim

Kaymanın iki kaynağı vardır: uzayan değer ve satır sayısı değişen cümle. İkisi de 320 px'te 390'dan önce bozulur.

```css
.olcum{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px} /* flex-wrap değil */
.olcum dd{white-space:nowrap;font-variant-numeric:tabular-nums}
/* Değişen cümle: olası bütün cümleler aynı hücrede durur, en uzunu yüksekliği belirler. */
.yigin{display:grid}
.yigin>*{grid-area:1/1;visibility:hidden}
.yigin>.acik{visibility:visible}
```

Cümle sayıyla kuruluyorsa `min-height` değerini 320 px'teki en uzun hâlin satır sayısından ver. Sekme panellerini de `.yigin` ile üst üste koy, kapalı olana `inert` ver; sekme değişince sayfa boyu değişmez. Panel geçişini `opacity .2s` ile yap; kapanan panelin `visibility` değişimini aynı süre geciktir (`transition:opacity .2s,visibility 0s .2s`).

## Basılma hissi

Tepki parmak değince başlar, eylem parmak kalkınca çalışır. Sekme, çip, liste satırı ve kart da düğmedir; hepsine yaz:

```css
.dugme,.sekme,.cip,.kart{transition:transform .1s cubic-bezier(.2,0,0,1)}
:is(.dugme,.sekme,.cip,.kart):active{transform:scale(.97)}
.sekme[aria-selected=true]{background:var(--ana);color:var(--ana-ustu)} /* yalnız renkle değil, zemin ya da çizgiyle */
:focus-visible{outline:3px solid var(--ana);outline-offset:2px}
.dugme:disabled{background:var(--cizgi);color:var(--soluk)} /* kapalı, açık gibi görünmesin */
```

iOS Safari `:active` stilini uygulasın diye sayfaya boş bir dinleyici ekle: `document.addEventListener('touchstart',()=>{},{passive:true})`. iOS Safari'de `navigator.vibrate` yoktur; titreşim yalnız ektir.

## Ölçüler

| Konu | Değer | Kaynak |
|---|---|---|
| Dokunma hedefi | 48 px hedef, 44 px taban, araları 8 px | Android 48dp, Apple 44pt; WCAG AA tabanı 24 px |
| Kontrast | yazı 4,5:1; büyük yazı, simge ve sınır 3:1 | WCAG 1.4.3, 1.4.11 |
| Yazı | gövde 16-17 px, en az 12 px; yazı alanı en az 16 px (iOS odakta yakınlaştırır); ekranda en çok 5-6 boy | Apple gövde 17pt, taban 11pt; boy sayısı deneyim |
| Süre | basma 100 ms, geçiş 200-300 ms; çıkış girişten kısa | NN/g |
| Eğri | giriş (0,0,0,1), çıkış (0.3,0,1,1), standart (0.2,0,0,1) | Material |
| Yay | sönüm 1; yalnız parmak hızı taşınıyorsa 0,8 | Apple WWDC18 |
| Alt çubuk | 3-5 sekme, etiket hep görünür; cam zemin altında da kontrast ölçülür | Material, Apple |
| Tepki | dokunuştan sonra 100 ms içinde görünür; INP 200 ms altı | web.dev |
| Yerleşim | 320 px'te yatay kaydırma yok | WCAG 1.4.10 |

Yalnız `transform` ve `opacity` oynat. Hareket yarıda kesilip yön değiştirebilsin. `prefers-reduced-motion` altında kaymayı solmaya çevir.

## Kaydırıcı

- En az 100 kademe ver. En büyük değer en küçüğün 100 katını geçiyorsa logaritmik ölçek kullan. Aralık genişse yanına yazılabilir alan ya da − / + düğmesi koy.
- `input` olayında değeri sakla, çizimi kare başına bir kez `requestAnimationFrame` içinde yap.
- Grafik ölçeği 1-2-5 kademeli olsun ve yumuşak geçsin; her adımda yeniden ölçeklenen grafik titrer.
- Kaydırıcı, sonucu ve grafiği aynı anda ekranda kalsın; yapışkan çubuğun arkasına girmesin.

## Akış

- İlk ekranda sıradaki tek adım durur. Vadesi gelen iş, isteğe bağlı işten önce gelir.
- Üç satırı geçen ayrıntıyı `<details>` içine al.
- İlk açılışta yalnız gerekli bilgiyi iste, gerisine varsayılan ver.
- Silme gibi eylemde "Geri al" sun. Geri alınamayan eylem ikinci bir onay ister. Hızlı çift dokunuş ikinci soruyu cevaplamaz; ilk dokunuşta kilitle.
- Cevaptan sonra doğru seçenek ve açıklama kaydırmadan görünsün.
- Bildirim, o anda değişen şeyi (ilerleme çubuğu, sonuç) örtmesin.
- Hata metni nedeni ve sıradaki adımı söylesin. Jargon ve algoritma adı yazma.

## Öğreten uygulama

- Önce tahmin, sonra gösterim: kullanıcı yönü seçer, eğri değişir, eski eğri iz olarak kalır.
- Yanlış şıkkın hangi hatadan geldiğini söyle. Yanlışı aynı oturumda bir kez, ertesi gün bir kez daha sor.
- Can hakkı, suçlayan bildirim ve hız ödülü koyma.
