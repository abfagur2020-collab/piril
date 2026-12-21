# Akımlı 2.7: arkadaşlar, güvenlik, hareket — uygulama planı

> Ajanlar için: superpowers:test-driven-development, ponytail ve karpathy-guidelines uygulanır. Her görev kendi worktree dalında yapılır.

**Hedef:** Uygulamaya geri dönme nedeni eklemek (arkadaş, dürtme, gece seri uyarısı, haftalık sıralama, Günün Devresi, seri takvimi), sunucu ve istemci güvenliğini saldırı denemesiyle sınamak, animasyonları videodaki 20 kurala göre düzeltmek.

**Mimari:** Build yok; `js/*.js` IIFE modülleri + `index.html`. Firebase Spark (Cloud Functions yok): istemci Firestore'a kurallarla yazar, bildirimi GitHub Actions gönderir.

**Yaklaşım seçimi:** (a) Cloud Functions + anlık bildirim: Blaze planı ve kart ister. (b) **Seçilen:** kurallar + saatlik Actions: ücretsiz, dürtme bildirimi en geç bir sonraki saatlik çalışmada gider. (c) Yalnız uygulama içi: kapalı uygulamaya ulaşmaz.

## Genel kısıtlar
- Yeni bağımlılık yok (istisna: yalnız test/CI). Dil Türkçe, sade, suçlamayan ton. Koyu ve açık tema, 390×844, 44 px dokunma alanı, `prefers-reduced-motion`.
- Bildirim dürüst olur: "X seni dürttü" yalnız X gerçekten dürttüyse; otomatik uyarı "X bugünü tamamladı" gibi doğru bilgi verir.
- Kullanıcıdan gelen her metin `esc`/`escA` ile basılır. Serbest metin mesaj yok; dürtme mesajı sabit listeden numaradır.
- `users/{uid}` şeması geriye uyumlu kalır. `main`'e dokunulmaz.
- Sürüm, CHANGELOG ve `sw.js` CACHE'i yalnız birleştiren kişi artırır.

## Ortak durum (Görev 0, S alanları)
- `ak: int[]` etkin günler (dayNum), artan, tekil, en çok 120. `hf: [hafta, xp]`, `hafta(gun) = floor((gun+3)/7)` (Pazartesi başlar).
- `dd: bool` arkadaş dürtmesi bildirimi (varsayılan true). `gece: bool` gece seri uyarısı (varsayılan true).
- `gd: [gun, isaret, toplam]` Günün Devresi: son oynanan gün, '0'/'1' dizisi (en çok 3), toplam tamamlanan.

## Firestore (Görev 1 kuralları, Görev 2 istemcisi)
`cift(a,b)` = küçük uid + '_' + büyük uid. `trGun` = floor((ms + 10800000) / 86400000).
| Yol | Alanlar | Kural |
|---|---|---|
| `users/{uid}` | mevcut + `pn` | yalnız sahibi; `ps`, `pn` istemcice değiştirilemez, silinemez, uydurulamaz |
| `pub/{uid}` | `ad` ≤20, `lakap` ≤16, `seri` 0–5000, `gun` int, `mask` 0–2^30-1 (bit0 = `gun`), `hafta` int, `hx` 0–20000, `t` int | get: sahibi ya da arkadaşı; list yok; yazma, silme: sahibi |
| `davet/{kod}` | `uid`, `ad`, `t` (= request.time) | kod `^[A-HJ-NP-Z2-9]{10}$`; get: girişli herkes; list yok; create: kendi uid'i; update yok; delete: sahibi |
| `dost/{cift}` | `u: [küçük, büyük]`, `kod`, `t` (= request.time) | create: kendisi `u` içinde, `davet/{kod}.uid` öteki kişi ve 30 günden yeni; get/list: `u` içindeki; update yok; delete: ikisinden biri |
| `durt/{f}_{k}` | `f`, `k`, `gun`, `m` 0–4, `gon` bool | create/update: `f` kendisi, dostluk var, `gun` = bugünün trGun'u ve öncekinden büyük, `gon == false`; get/list: `f` ya da `k`; delete: dostluk yoksa ikisinden biri |

## Görev 1: Sunucu ve kurallar (dal `is/sunucu`)
Dosyalar: `firestore.rules`, `.github/**`, `sw.js` (yalnız push, reminderText bölümü), `tests/hatirlat.mjs`, yeni `tests/kurallar-saldiri.mjs` (emülatör yoksa açıkça ATLANDI yazar), yeni `tests/durtme-sunucu.mjs`.
- [ ] Önce kanıtla, sonra düzelt: `s: 'null'` olan tek belge bütün çalışmayı düşürüyor; `p.endpoint` keyfi adrese istek attırıyor (SSRF); 410 yolunda `update` hatası; asılı kalan uç nokta (zaman aşımı).
- [ ] Uç nokta izin listesi: https, `fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.push.apple.com`, `*.notify.windows.com`.
- [ ] Kurallar yukarıdaki tablo; emülatörde olumlu ve saldırı senaryoları.
- [ ] Dürtme: `durt` (`gun`=bugün, `gon`=false) → dostluk hâlâ varsa, alıcıda `p` varsa, `dd !== false` ise, bugün etkin değilse tek bildirimde topla: "Ayşe seni dürttü: Hadi bugünü de yap!" / "Ayşe ve 2 arkadaşın seni dürttü". Günde en çok 3. Yalnız TR 09–23.
- [ ] Gece uyarısı: TR 21–24, `rem` açık, `gece !== false`, bugün etkin değil, canlı seri ≥ 2; günde bir (`pn`). Arkadaş bugün etkinse "Ayşe bugünü tamamladı. 12 günlük serin gece yarısı bitiyor.", yoksa "12 günlük serin gece yarısı bitiyor. Tek kısa ders yeter."
- [ ] Cron saatlik; günlük hatırlatma yalnız TR 19 ve sonrası. Actions SHA'ya sabit, `npm install --ignore-scripts`, sürümler sabit.

## Görev 2: Arkadaşlar istemcisi (dal `is/arkadas`)
Dosyalar: `js/arkadas.js`, `index.html` (profil/ana ekran kancası, `cloudDelete`, `#davet=KOD`), `js/reminders.js` (yerel 22.00 uyarısı), `privacy.html`, `FIREBASE.md`, `tests/arkadas.mjs`.
- [ ] Davet bağlantısı `#davet=KOD` (navigator.share, yoksa kopyala) ve elle kod girme; kabulden önce kimin daveti olduğu ve neyin paylaşılacağı gösterilir.
- [ ] Liste: ad, lakap, seri, bugün yaptı mı, ortak seri (iki maskeden hesaplanır), haftalık sıralama, "Dürt" düğmesi (arkadaş bugün yapmadıysa, günde bir), arkadaşı çıkar (kendi kodunu da yeniler). En çok 20 arkadaş.
- [ ] Gelen dürtme ana ekranda kart olarak görünür. Ayarlarda `dd` ve `gece` anahtarları. Hesap silme `pub`, `davet`, `dost`, `durt` kayıtlarını da siler.

## Görev 3: Günün Devresi ve seri takvimi (dal `is/gunluk`)
Dosyalar: `js/gunluk.js`, `index.html` kancası, `tests/gunluk.mjs`.
- [ ] Herkese aynı 3 soru (günden türeyen seçim; kolay, orta, zor; o gün için tek hak). Sonuç paylaşımı: "Akımlı Günün Devresi · 21 Aralık ⚡⚡🔌 2/3" + bağlantı; cevap sızdırmaz.
- [ ] Profilde aylık seri takvimi (`S.ak`), ekran okuyucu özeti ile.

## Görev 4: Hareket (dal `is/hareket`)
Dosyalar: `index.html` CSS'i, `js/ui-kit.js`, `tests/hareket.mjs`.
- [ ] Videodaki 20 kural tek tek denetlenir; tablo olarak raporlanır; yalnız ihlaller düzeltilir.

## Görev 5: İstemci güvenliği (dal `is/istemci`)
Dosyalar: `index.html` (head, XSS noktaları), `js/*` (arkadas/gunluk hariç), `android/**`, `tests/guvenlik.mjs`.
- [ ] CSP meta, referrer politikası, XSS/prototip kirletme saldırı denemesi (yedek dosyası, bulut kaydı, hash), Android `allowBackup=false`, FileProvider daraltma, `npm audit`.

## Review Focus
- Çevrimdışı ya da anonim giriş kapalı: arkadaş ekranı hata değil açıklama gösterir.
- Arkadaş hesabını silmiş: liste çökmez.
- Gece yarısı ve saat dilimi: gün numarası istemci ve kuralda aynı (TR).
- Çıkarılan arkadaş eski kodla geri giremez.
- Eski kayıt (yeni alanlar yok) sorunsuz açılır.
