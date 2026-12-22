# Ödeme kurulumu (Akımlı Pro)

Bu adımlar bitene kadar uygulamada satış görünmez ve her özellik herkese açıktır. Önce deneme (sandbox) ile kur, sonra canlıya geç.

1. **İşletme:** Satış ve fatura için vergi mükellefiyeti gerekir; en basit yol şahıs şirketidir. Genç girişimci istisnasını ve mobil uygulama kazanç istisnasını (GVK mük. 20/B) mali müşavire sor.
2. **iyzico deneme hesabı:** https://sandbox-merchant.iyzipay.com → Ayarlar → API anahtarları.
3. **iyzico'ya sor (canlı başvuruda):** Uygulama TC kimlik numarası toplamaz, alıcı alanına `11111111111` yollar. Bunun hesabın için uygun olduğunu yazılı doğrulat. Değilse forma kimlik no alanı eklenmelidir.
4. **Sunucu:** Cloudflare hesabı aç, bu klasörde sırayla çalıştır (her `secret put` değeri sorar):
   ```bash
   npx wrangler login
   ```
   ```bash
   npx wrangler secret put IYZICO_API
   ```
   ```bash
   npx wrangler secret put IYZICO_GIZLI
   ```
   ```bash
   npx wrangler secret put FIREBASE_SA
   ```
   ```bash
   npx wrangler deploy
   ```
   `FIREBASE_SA` için GitHub'dakini kopyalama: Google Cloud'da yalnız **Cloud Datastore User** rollü ayrı bir hizmet hesabı aç, onun JSON'unu yapıştır.
5. **Bildirim:** iyzico paneli → Ayarlar → Üye İşyeri Ayarları → Üye İşyeri Bildirimleri → `https://<worker adresi>/bildirim`. Kullanıcı ödeyip pencereyi kapatırsa üyeliği bu açar.
6. **Uygulama:** `index.html`'de `ODEME`'ye worker adresini yaz (sonunda `/` yok) ve aynı adresi CSP `connect-src`'ye ekle. `kosullar.html`'deki `[[…]]` alanlarını doldur, "Taslak" kutusunu sil. `node tests/yayin.mjs` eksik kalanı söyler.
7. **Kurallar:** `firestore.rules` main'e gelince kendiliğinden yayınlanır.
8. **Dene:** iyzico'nun deneme kartlarıyla başarılı, başarısız ve "ödeyip sekmeyi kapat" durumlarını dene.
9. **Canlı:** `wrangler.toml`'da `IYZICO_ADRES` = `https://api.iyzipay.com`, canlı anahtarlarla 4. adımı yinele. Kendi kartınla en ucuz planı al, iade et.

## İşletme
- **İade:** iyzico panelinden iade et, sonra Firestore'da `hak/{uid}` belgesini sil. `uid`, iyzico'daki alıcı kimliğidir. İade kendiliğinden üyeliği kapatmaz.
- **"Ödedim, açılmadı":** iyzico'daki sepet numarası = Firestore `siparis/{id}`. `durum: bekliyor` ise panelden bildirimi yeniden gönder. Günlük: `npx wrangler tail`.
- **Fatura:** Her satış için e-Arşiv fatura düzenlenir; bu kod fatura kesmez.
- **Sözleşme değişirse:** `kosullar.html` sürümü ile `worker.mjs`'teki `SOZLESME` birlikte güncellenir.
