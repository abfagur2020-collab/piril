# Bulut yedeği kurulumu (Firebase)

Uygulama, `index.html` içindeki `const FB = null;` satırı doluysa Profil ekranında **Hesap** bölümünü gösterir: Google ile giriş, otomatik bulut yedeği, çıkış ve hesap silme. Boşken uygulama eskisi gibi yalnız cihazda çalışır.

## 1. Proje
1. https://console.firebase.google.com → **Proje ekle** → ad: `piril`. Google Analytics gerekmez, kapatılabilir.
2. Proje ana sayfasında **</>** (Web) simgesi → uygulama adı `Akımlı` → **Kaydet**. Firebase Hosting kutusunu işaretleme.
3. Gösterilen `firebaseConfig` içinden `apiKey`, `authDomain`, `projectId`, `appId` değerlerini kopyala.

## 2. Google ile giriş
1. **Authentication** → **Başlayın** → **Sign-in method** → **Google** → Etkinleştir → destek e-postasını seç → Kaydet.
2. **Authentication → Settings → Authorized domains** → **Alan adı ekle** → `abfagur2020-collab.github.io`.

## 2b. Google düğmesine uygulamanın adresini tanıt (iPhone için şart)
Giriş, Google'ın kendi düğmesiyle (Google Identity Services) yapılır; düğme uygulamanın adresinde çalışmak için izin ister.
1. https://console.cloud.google.com/apis/credentials?project=piril-be8a2 → **OAuth 2.0 İstemci Kimlikleri** altında **Web client (auto created by Google Service)**.
2. **Yetkili JavaScript kaynakları** → **URI ekle** → `https://abfagur2020-collab.github.io` (sonunda / ve /piril yok) → **Kaydet**.
3. Birkaç dakika sonra `node tests/gis-koken.mjs` "Hepsi geçti" demeli.

Neden: Firebase'in kendi giriş penceresi firebaseapp.com'da çalışır; iPhone Safari siteler arası depolamayı ayırdığı için
"missing initial state" hatası verir. Google düğmesi kimlik belgesini doğrudan uygulamaya verir, uygulama Firebase'e
`signInWithCredential` ile girer. Düğme Safari'de Google'a girili hesabı "… olarak devam et" diye gösterir.

## 2c. Günlük hatırlatma bildirimi (iPhone ve bilgisayar için)
iPhone, ana ekrandaki web uygulamasının arka planda kendi kendine kontrol yapmasına izin vermez; bildirim yalnız
sunucudan gelebilir (Web Push). Sunucu olarak GitHub Actions kullanılır: `.github/workflows/hatirlat.yml` her akşam
~20.00'de (TR) `.github/hatirlat/gonder.mjs`'i çalıştırır; abonesi olan ve o gün hedefini tutturmayan kullanıcıya
bildirim gider. Karar ve metin `sw.js`'teki `reminderText` ile aynıdır (Android'deki telefon içi kontrol).
1. Firestore → **Kurallar**: bu klasördeki `firestore.rules`'u yapıştır → **Yayınla** (p ve ps alanları eklendi).
2. Firebase konsolu → ⚙ **Proje ayarları** → **Hizmet hesapları** → **Yeni özel anahtar oluştur** → JSON iner.
3. GitHub deposu → **Settings → Secrets and variables → Actions → New repository secret**:
   - `FIREBASE_SA`: indirilen JSON dosyasının tüm içeriği.
   - `VAPID_PRIVATE`: bildirim gizli anahtarı (açık anahtarı `index.html`'deki `VAPID`; çift birlikte üretildi).
4. **Actions → Günlük hatırlatma → Run workflow** ile elle dene; günlükte "gönderilen" sayısı görünür.
Kullanıcı tarafı: Profil → Hatırlatıcı açılır, Google ile giriş yapılmış olmalı; iPhone'da uygulama ana ekrana eklenmiş olmalı (iOS 16.4+).

## 2d. Girişsiz kullanıcılar da buluta (anonim kayıt) — otomatik
Karakterini oluşturan herkes, Google'a girmese de, Firebase'e kimliksiz (Anonymous) hesapla girer. Belgesi `users/{uid}`:
`ad`, `lakap`, `xp` ayrı alan (konsolda belgeyi açmadan okunur), `s` tüm ilerleme. Sonra Google ile girerse aynı hesap
Google'a bağlanır (`linkWithCredential`), uid ve belge aynı kalır. O Google hesabı daha önce kullanılmışsa anonim kayıt
silinir, Google hesabına girilir, iki ilerleme birleşir. Çıkış ya da "Buluttaki kaydımı sil" sonrası o cihazda bir daha
anonim kayıt açılmaz.

Kurulum elle gerekmez: `.github/workflows/kurulum.yml` (`.github/kurulum/kur.mjs`), `firestore.rules` main'e her
geldiğinde FIREBASE_SA ile (a) Anonymous girişi açar, (b) kuralları yayınlar. Sonuç: GitHub → Actions → Firebase kurulumu
(her adım "açıldı / zaten açık / yayınlandı / zaten güncel" yazar). Elle yapmak istersen:
1. Authentication → Sign-in method → **Anonymous** → Etkinleştir.
2. Firestore → Kurallar → `firestore.rules`'u yapıştır → Yayınla (`ad`, `lakap` alanları eklendi).
İkisi yapılmadan da uygulama bozulmaz: anonim giriş sessizce başarısız olur; eski kurallarda yedek `ad`/`lakap`sız yazılır.

Kimleri görürüm: Firestore Database → Veri → `users`. Her belgede `ad`, `lakap`, `xp`. Anonim kullanıcılar
Authentication → Users'ta "(anonim)" görünür.

KVKK: karakter ekranında "adın, lakabın, XP'n ve ilerlemen buluta kaydedilir; geliştirici görebilir; Ayarlar › Hesap'tan
silebilirsin" bilgisi gösterilir (6698 sayılı Kanun m.10 aydınlatma). Ad gerçek ad olmak zorunda değildir (karakter adı).

## 3. Veritabanı
1. **Firestore Database** → **Veritabanı oluştur** → konum `eur3 (europe-west)` → **Üretim modunda başla**.
2. **Kurallar** sekmesine bu klasördeki `firestore.rules` dosyasının içeriğini yapıştır → **Yayınla**.

## 4. Uygulamaya bağla
`index.html` içinde:
```js
const FB = { apiKey: '…', authDomain: 'piril-xxxx.firebaseapp.com', projectId: 'piril-xxxx', appId: '1:…:web:…' };
```
Bu değerler gizli bilgi değildir (her Firebase web uygulamasında sayfanın içinde durur); veriyi kurallar korur.

## Nasıl çalışır
- Google girişi isteğe bağlıdır. Girişsiz kullanım tam çalışır (App Store 5.1.1(v)); girişsiz kullanıcının karakteri ve ilerlemesi anonim hesapla yedeklenir (bkz. 2d).
- Giriş Google düğmesiyle (GIS) yapılır, Firebase'e kimlik belgesiyle girilir (bkz. 2b). Firebase'in açılır penceresi ve yönlendirmeli girişi iPhone Safari'de çalışmaz.
- Her kullanıcının tek belgesi vardır: `users/{uid}`. Cevaplardan 3 sn sonra yazılır; uygulama arka plana geçince hemen yazılır.
- Her yazmadan önce bulut okunur. Başka cihaz daha yeni bir kayıt bıraktıysa birleştirilir: XP'si yüksek olan temel, biten derslerin en iyi puanı ve en uzun seri ikisinden alınır.
- Hesabı sil: bulut belgesi ve Firebase kullanıcısı silinir, bu cihazdaki ilerleme kalır (App Store ve Google Play hesap silme şartı).
- Ücretsiz Spark planı bu kullanım için yeterlidir (yazma başına 1 okuma + 1 yazma).

## Mağaza için ileride
- iOS sürümünde Google girişi varsa **Apple ile Giriş** de eklenmeli (App Store 4.8).
- Gizlilik politikası ve KVKK aydınlatma metni gerekir: toplanan veri e-posta, ad ve uygulama ilerlemesidir.

Test: `node tests/bulut.mjs`, `node tests/anonim.mjs`, `node tests/kurulum.mjs` (sahte Firebase/Google ile, internet gerekmez).
