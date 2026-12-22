# 2.11.0: Ohmie ile yarışacak seviye — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ohmie'nin güçlü olduğu dört yerde (uygulamalı soru, arıza bulma, sesli ders, tarihli plan) Türkçe ve doğrulanabilir bir karşılık vermek.

**Architecture:** Her özellik `js/` altında ayrı bir IIFE modülüdür; `index.html` yalnız yönlendirir ve biçim verir. Bütün sayılar formülden ya da küçük bir düğüm çözücüsünden gelir ve testte doğrulanır.

**Tech Stack:** Derlemesiz JS, SVG, Playwright testleri.

**Spec:** Bu dosyanın "Ohmie karşılaştırması" bölümü.

## Ohmie karşılaştırması

| Ohmie'de var | Bizde | Karar |
|---|---|---|
| Canlı devre simülasyonu | Osiloskop, 3 devre | 7 devreye çıkar, 30 mülakat sorusu (Görev 1-2) |
| Fault Finder | Yok | Arıza masası: ölçü aletiyle arıza bul (Görev 3) |
| Sesli ders (yorumlarda simgeleri kötü okuduğu yazıyor) | Yok | Kartı dinle, birimler ve simgeler Türkçe okunur (Görev 4) |
| Sınav tarihine göre plan | Yok | Mülakat gününe göre günlük plan (Görev 5) |
| 1.700+ ders, matematik, robotik, PCB aracı, topluluk | 42 ders | Yarışma: odağı dağıtır |
| Yapay zekâ sohbeti | Yok | Şimdi değil: sunucu, sürekli maliyet ve yanlış cevap riski |
| Hata bildirme | Yok | Kullanıcı kararı bekler: bildirimin gideceği adres ve Firestore kuralı gerekir |

## Global Constraints

- Metinler Türkçe, mühendislik terimleri doğru; benzetmeyle terim değiştirilmez.
- Yeni özelliklerin hepsi ücretsiz, çevrimdışı çalışır, dışarıya veri göndermez.
- Yazı en az 12 px, dokunma hedefi en az 44 px, 320 px'te taşma yok; `mobil-tasarim` ölçümü geçer.
- Yeni her `js/` dosyası `sw.js` listesinde; sürüm `sw.js`, `js/ui-kit.js`, `build.gradle` içinde 2.11.0.
- `main` dalına yalnız kullanıcı onayıyla.

## Review Focus

- Türkçe sesi olmayan telefon: İngilizce sesle okumaz, bunu söyler.
- Geçmiş ya da bugünkü mülakat tarihi: eksi gün göstermez, planı bitirir.
- Bütün dersleri bitmiş kullanıcı: "0 ders" yerine prova önerir.
- Bozuk ya da dolu `localStorage`: ekran açılır.
- Dinleme sürerken sayfadan çıkma: ses kesilir.

### Task 1: Dört yeni devre

**Files:** Create `js/dalga-devre.js`; Modify `js/scope-sim.js`; Test `tests/dalga.mjs`

**Interfaces:** Produces `PirilScope.DEVRE[tip] = {hesap(v) → ham değerler, tepe(v) → ölçekler, sahne(v, o, y) → ekranKur çıktısı, ayar: AYAR satırları}`; tipler `boost`, `motor`, `kapi`, `onsarj`.

- [x] Test: boost CCM/DCM sınırında iki formül eşit; motor enerji dengesi (V·D·I = E·I + I²R); kapı geçiş süresi Qgd/I; ön şarj direnç enerjisi R'den bağımsız.
- [x] Devreleri yaz, `tepeler` ve `sahne` önce `DEVRE` kaydına baksın.

### Task 2: 30 soru ve alan seçimi

**Files:** Create `js/dalga-sorular.js`; Modify `js/dalga-mulakat.js`, `index.html`; Test `tests/dalga.mjs`

**Interfaces:** Produces `PirilDalga.sec(son, alan)`; alan: `karisik`, `guc`, `motor`, `analog`; adresler `#dalga`, `#dalga-guc`, `#dalga-motor`, `#dalga-analog`.

- [x] Test: tam 30 soru, benzersiz kimlik; her birinin yönü, başlangıcı çözülmemiş ve örnek çözümü doğru; alan süzgeci; art arda 4 karışık görüşmede soru tekrarı en az.
- [x] 20 soruyu ekle (boost 4, motor 5, kapı 5, ön şarj 3, buck 1, RC 1, op-amp 1).

### Task 3: Arıza masası

**Files:** Create `js/ariza.js`; Test `tests/ariza.mjs`

**Interfaces:** Produces `PirilAriza = {VAKA, coz(net), oku(vaka, ariza), enAz(vaka), ekran(app, c)}`; adres `#ariza`.

- [x] Test: 8 vaka, her birinde 4 arıza; her arıza belirtiyi üretir ve ölçümle ötekilerden en az 0,3 V ayrılır.
- [x] Ekran: belirti, şema, dokununca ölçen noktalar, ölçüm defteri, teşhis, açıklama ve sağlam değerlerle karşılaştırma.

### Task 4: Kartı dinle

**Files:** Create `js/dinle.js`; Modify `index.html` (`intro`); Test `tests/dinle.mjs`

**Interfaces:** Produces `PirilDinle = {okunus(metin) → string, dugme(i) → html, bagla(kok, metinler)}`.

- [x] Test: `okunus('10 kΩ') === '10 kiloohm'`, `'%20' → 'yüzde 20'`, `'5 V’ta' → '5 voltta'`; bütün kart metinlerinde okunamayan simge kalmaz.

### Task 5: Mülakat günü planı

**Files:** Create `js/hazirlik.js`; Modify `index.html`; Test `tests/hazirlik.mjs`

**Interfaces:** Produces `PirilHazirlik = {plan({bugun, hedef, kalan, basta, vade, yapilan}) → {gun, mod, isler}, ...}`; kayıt yalnız cihazda, `piril-plan`.

- [x] Test: dersler son 3 günden önce biter; son 3 gün yeni ders yok; geçmiş tarih `bitti`; kalan 0 ise ders işi yok.

### Task 6: Yayın hazırlığı

- [x] Sürüm 2.11.0, `mobil-tasarim` ölçümü (390/320, açık/koyu), bütün testler, CI. Canlıya alma kullanıcı onayıyla.

## Sırada (bu sürümde değil)

Hata bildirme düğmesi, 21-30 günlük ek tekrar, görüntülü mülakat havuzunu büyütmek, karneyi paylaşmak.
