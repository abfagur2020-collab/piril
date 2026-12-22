# Ödeme altyapısı ve yayın hazırlığı: tasarım ve plan

**Hedef:** Uygulama satışa açılabilir hâle gelsin; anahtarlar girilene kadar kullanıcı için hiçbir şey değişmesin.

## Kararlar
| Konu | Seçilen | Elenen ve nedeni |
|---|---|---|
| Sağlayıcı (web) | iyzico Checkout Form | Lemon Squeezy: 16.11.2026'da yeni satıcı kaydını kapattı. Paddle: işlem başı 5 % + 50 sent, düşük TL fiyatta pahalı; şirket kurmadan satış gerekirse yedek seçenek |
| Sunucu | Cloudflare Worker (`odeme/worker.mjs`), bağımlılıksız | Cloud Functions: Blaze planı ister. GitHub Actions: anlık yanıt veremez |
| Model | Süreli tek ödeme (30 / 365 gün), otomatik yenileme yok | Abonelik: iptal ve yenileme yükümlülükleri, iyzico'da ek ürün |
| Ücretli olan | Mülakat: ücretsizde haftada 1 görüşme; Pro'da sınırsız ve CV'ye özel | Dersleri kilitlemek: var olan kullanıcıdan hak geri alınır |
| Android | Satın alma gösterilmez, web'de alınmış Pro çalışır | Play içinde dijital içerik satışı Google Play Billing ister |

## Akış
1. Uygulama, Firebase kimlik belgesiyle `POST /basla` çağırır. Fiyat yalnız sunucudadır.
2. Worker belgeyi doğrular (yalnız Google hesabı), `siparis/{id}` yazar, iyzico formunu açar, adresini döner. Kart bilgisi uygulamaya ve Worker'a hiç gelmez.
3. iyzico kullanıcıyı `/donus`'e yollar; ayrıca `/bildirim`'e haber verir. İkisi de aynı işi yapar: sonucu `token` ile iyzico'dan **kendisi sorar**, imzayı, tutarı, para birimini ve siparişi karşılaştırır.
4. `hak/{uid}.bitis` ve siparişin durumu tek işlemde yazılır; aynı ödeme iki kez süre eklemez.
5. İstemci `hak/{uid}` belgesini yalnız okur (`firestore.rules`).

## Sınır
İçerik statik dosyadır: kod bilen biri istemcideki kilidi aşabilir. Sunucu yalnız "kim ödedi" bilgisini korur. Gerçek kilit için ücretli içerik sunucudan gelmelidir; satış başlayınca değerlendirilir.

## Görevler
- [x] `odeme/worker.mjs` + `tests/odeme-sunucu.mjs`
- [x] `hak` kuralı + `tests/kurallar-saldiri.mjs`
- [x] `js/pro.js`, `index.html` kancaları + `tests/pro.mjs`
- [x] `kosullar.html`, `privacy.html` düzeltmeleri
- [x] CI: `test.yml` (testler, kurallar emülatörde, Android derlemesi); API 36
- [x] `YAYIN.md`, `odeme/KURULUM.md`, `tests/yayin.mjs`
