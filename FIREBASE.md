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
sunucudan gelebilir (Web Push). Sunucu olarak GitHub Actions kullanılır: `.github/workflows/hatirlat.yml` saatte bir (TR 09.37–23.37)
`.github/hatirlat/gonder.mjs`'i çalıştırır; akşam (TR 19'dan sonra) abonesi olan ve o gün hedefini tutturmayan kullanıcıya
günlük hatırlatma gider. Aynı iş arkadaş dürtmelerini ve gece seri uyarısını da gönderir (bkz. 2e). Karar ve metin `sw.js`'teki `reminderText` ile aynıdır (Android'deki telefon içi kontrol).
1. Firestore → **Kurallar**: bu klasördeki `firestore.rules`'u yapıştır → **Yayınla** (main'e gelince `kurulum.yml` kendisi de yayınlar).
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

## 2e. Arkadaşlar (davet, dürtme, haftalık sıralama)
Konsolda elle iş yoktur: `firestore.rules` main'e gelince `kurulum.yml` kuralları yayınlar (bkz. 2d). Dizin de gerekmez.
İstemci kodu `js/arkadas.js`. Belgeler:

| Yol | İçerik | Kim görür |
|---|---|---|
| `pub/{uid}` | `ad`, `lakap`, `seri`, `gun` (son etkin gün), `mask` (30 bit, bit0 = `gun`), `hafta`, `hx` (haftalık XP), `t` | sahibi ve arkadaşları |
| `davet/{kod}` | `uid`, `ad`, `t`; 10 karakterlik kod, 30 gün geçerli | kodu bilen girişli kişi |
| `dost/{küçükUid_büyükUid}` | `u`, `kod`, `t` | iki taraf |
| `durt/{gönderen_alıcı}` | `f`, `k`, `gun` (TR günü), `m` (0–4, hazır mesaj numarası), `gon` | iki taraf |

- `pub` yalnız arkadaşı ya da geçerli daveti olan kullanıcı için yazılır, değişmediyse yeniden yazılmaz, ikisi de kalmayınca silinir.
- Kullanıcı kendi kodlarını `users/{uid}.s` içindeki `dk` alanında tutar (davetler listelenemez); silme ve yenileme bunları kullanır.
- Birini çıkarmak eski kodu da siler: çıkarılan kişi aynı bağlantıyla geri giremez.
- Sunucunun yazdığı alanlar (istemci değiştiremez): `users.ps` son günlük hatırlatma günü; `sunucu/{uid}` = `{ gun, durt, gece }` o gün giden dürtme sayısı ve gece uyarısı (kurallarda tanımsız, istemciye kapalı; ertesi gün silinir);
  `durt.gon` = sunucu bu dürtmeyi ele aldı (bildirim gitti ya da gerekmedi; "bildirildi" anlamına gelmez).
- Dürtme bildirimi: saatlik iş, bugünün `gon == false` belgelerini TR 09–23 arasında, günde en çok 3 bildirim olarak gönderir. Alıcının
  Hatırlatıcı'sı ve "Arkadaş dürtmeleri" anahtarı açık olmalı; değilse dürtmeyi uygulamayı açınca ana ekrandaki kartta görür.
  GitHub zamanlayıcısı gecikebilir; süre "yaklaşık bir saat"tir.
- Gece seri uyarısı: web'de aynı iş 21.00–24.00 arasında gönderir. Dün çalışmış ve dondurma hakkı olana "serin bitiyor" değil "dondurma hakkını harcar" denir. Android uygulamasında telefonun kendisi 22.00'de gösterir (yerel bildirim 1002).
- **Android uygulaması (Capacitor) sınırı:** WebView'de Web Push yoktur, FCM de kurulu değildir. Bu sürümde arkadaş dürtmesi bildirim olarak
  gelmez, yalnız uygulama açılınca kart olarak görünür. Bildirim için `@capacitor/push-notifications` + FCM ve sunucuda FCM gönderimi gerekir.
- Kota (ücretsiz plan: günde 50 bin okuma): bir yenileme, N arkadaşta yaklaşık 2N + 3 okumadır; en çok 60 saniyede bir yapılır.
- Anonim kayıt daha önce kullanılmış bir Google hesabına geçince anonim hesabın arkadaşları taşınamaz: kayıtları silinir, kullanıcıya yeniden eklemesi söylenir.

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
- Her kullanıcının ilerlemesi tek belgededir: `users/{uid}`. Cevaplardan 3 sn sonra yazılır; uygulama arka plana geçince hemen yazılır.
- Her yazmadan önce bulut okunur. Başka cihaz daha yeni bir kayıt bıraktıysa birleştirilir: XP'si yüksek olan temel, biten derslerin en iyi puanı ve en uzun seri ikisinden alınır.
- Hesabı sil: bulut belgesi, arkadaş kayıtları (`pub`, `davet`, `dost`, `durt`) ve Firebase kullanıcısı silinir, bu cihazdaki ilerleme kalır (App Store ve Google Play hesap silme şartı).
- Ücretsiz Spark planı bu kullanım için yeterlidir (yazma başına 1 okuma + 1 yazma).

## Mağaza için ileride
- iOS sürümünde Google girişi varsa **Apple ile Giriş** de eklenmeli (App Store 4.8).
- Gizlilik politikası ve KVKK aydınlatma metni gerekir: toplanan veri e-posta, ad ve uygulama ilerlemesidir.

Test: `node tests/bulut.mjs`, `node tests/anonim.mjs`, `node tests/arkadas.mjs`, `node tests/kurulum.mjs` (sahte Firebase/Google ile, internet gerekmez).
