# Yayın kontrol listesi

Kodla çözülenler yapıldı; aşağıdakiler hesap, belge ya da cihaz ister.

## Satıştan önce şart
- [ ] **Barındırma:** GitHub Pages ticari siteye izin vermez (GitHub Pages limits). Cloudflare Pages'e taşı: derleme `node scripts/copy-web.mjs`, çıktı `www`. Yeni adresi Firebase Authorized domains'e, Google OAuth JavaScript kaynaklarına, `wrangler.toml` `UYGULAMA`'ya ve `index.html`'deki `PirilArkadas.kur` → `adres`'e ekle. Adres değişince cihazdaki ilerleme taşınmaz: kullanıcılar önce Google ile girmeli.
- [ ] **İletişim:** `privacy.html`'de veri sorumlusunun adı ve e-postası yok. KVKK ve Google Play ister.
- [ ] `kosullar.html` ve `privacy.html`'i bir hukukçuya okut.
- [ ] `odeme/KURULUM.md`.

## Google Play'den önce şart
- [ ] İmza anahtarı: `android/keystore.properties` ve `.jks`. İkisini de yedekle, depoya koyma.
- [ ] API 36'yı gerçek telefonda dene (Android 15 ve 16): üst ve alt çubuk altında kalan içerik, geri hareketi, Google girişi, bildirim.
- [ ] Mülakatta kamera ve ses tanıma için `AndroidManifest.xml`'de `CAMERA` ve `RECORD_AUDIO` izni yok; uygulamada yazarak yanıt verilir. Eklersen Veri Güvenliği formuna yaz.
- [ ] Yeni kişisel geliştirici hesabında kapalı test şartını Play Console'dan kontrol et.
- [ ] Android'de Pro satışı istersen Google Play Billing gerekir. Şimdilik uygulama satış göstermez, web'de alınan üyelik çalışır.

## Güvenlik
- [ ] Firebase App Check: sahte anonim hesapla kota tüketmeyi zorlaştırır. Önce izleme modunda aç.
- [ ] Google Cloud'da API anahtarını site adresiyle sınırla.
- [ ] Firestore için bütçe ve kullanım uyarısı, günlük yedek.
- [ ] GitHub, Google, Cloudflare ve iyzico hesaplarında iki adımlı doğrulama; `main` için "Testler" zorunlu olsun.
- Bilinen sınır: ücretli içerik statik dosyadadır, kod bilen biri istemci kilidini aşabilir.

## Sonraki adımlar (öncelik sırasıyla)
1. Satışı açmadan 20-30 kişiyle dene: 7. gün geri dönüş ve haftalık mülakat sayısı.
2. İnsanlar ikinci mülakatı istiyorsa satışı aç; istemiyorsa Pro'nun içeriğini değiştir.
3. Ücretli içeriği sunucudan ver (yeni soru paketleri), kilit o zaman gerçek olur.
