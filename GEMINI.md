# Akımlı / Pırıl — Proje Belleği ve Teslim Kuralları

Bu çalışma alanındaki değişikliklerde kullanıcı hatırlatmadan şu kontrolleri her zaman otomatik uygula:

1. **Canlı Yayın (`main`) ve Önbellek (`sw.js`) Kontrolü:**
   - Uygulamanın GitHub Pages canlı adresi (`https://abfagur2020-collab.github.io/piril/`) varsayılan olarak **`main`** dalını yayınlar; `.github/workflows` altında yalnızca `hatirlat.yml` ve `kurulum.yml` bulunur.
   - Bir özellik branch'inde (`feat/...`) geliştirme bitip testler geçtiğinde, canlı kullanıcı/telefonun güncellemeyi görebilmesi için değişikliğin **`main`** dalına merge edilip edilmediğini proaktif olarak kontrol et. Kullanıcı canlıda görecekse `main`'e merge/push için onay iste; feature branch'te bırakılacaksa bunu açıkça belirt.
   - `index.html`, `js/*.js` veya görünüm dosyaları değiştiğinde `sw.js` içindeki `const CACHE = '...'` sürüm adını artır ki telefondaki PWA / tarayıcı önbelleği eski sürümü tutmasın.
   - Giriş (Firebase Auth) işleminin uygulama kodunu değil yalnızca kullanıcı kaydını (`piril-v1`) eşitlediğini unutma; yeni sürüm yayına alındığında ilk yüklemede sayfa yenileme gerekebileceğini not et.

2. **Görsel ve E2E Mobil Doğrulama:**
   - Playwright testlerini çalıştırırken `NODE_PATH="C:\Users\lenovo\Desktop\baykar sınav\piril\node_modules"` kullan.
   - Arayüz/etkileşim değişikliklerinden sonra tüm test paketini (`$env:HIZ="4"; node tests/hepsi.mjs`) %100 hatasız çalıştır.
   - Kullanıcıya sunulan görünür UI değişikliklerini mümkün olduğunda yerel HTTP sunucusu (`sw.js` + `js/*.js` dahil) üzerinden mobil görünümde (`390×844`) ekran görüntüsü alıp görseli `read_file` ile inceleyerek doğrula.
   - Yalnız belirli bağlamlarda açılan öğelerin (ör. hesap makinesi `#hsb` yalnız sayısal `num` sorularda çıkar) nerede göründüğünü açıkça yaz.

3. **Mimari ve Veri Bütünlüğü:**
   - Modüler kodları `js/*.js` altında build gerektirmeyen temiz IIFE modülleri olarak koru (`index.html` içine tekrar kopyalama).
   - `firestore.rules` şemasını bozma; yeni durum alanlarını `S` (`piril-v1` -> Firestore `s` alanı) ile uyumlu tut.
   - Kullanıcıdan açık onay almadan `git push` veya `main`'e merge yapma.
