/* Akımlı Pro: süreli üyelik (otomatik yenileme yok). Ödeme sunucusu odeme/worker.mjs; "kim ödedi" bilgisi hak/{uid} belgesindedir, yalnız sunucu yazar.
   ODEME (index.html) boşken satış kapalıdır: hiçbir ekran, kısıt ya da bağlantı görünmez, her şey herkese açıktır.
   Buradaki kısıt istemcidedir (içerik statik dosya): dürüst kullanıcı içindir, kopya koruması değildir. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilPro = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (root) {
  'use strict';
  const HAK = 'piril-pro', MULAKAT = 'piril-mulakat'; // {uid, bitis} · son ücretsiz görüşmenin haftası
  const HATA = {
    kimlik: 'Oturumun doğrulanamadı. Çıkış yapıp yeniden gir.', google: 'Satın almak için Google hesabınla girmelisin.', sik: 'Çok sık denedin. Bir dakika sonra yeniden dene.',
    ad: 'Adını kontrol et.', soyad: 'Soyadını kontrol et.', tel: 'Telefonu 05XX XXX XX XX biçiminde yaz.', il: 'İli kontrol et.', adres: 'Adresin en az 10 karakter olmalı.', onay: 'Devam etmek için sözleşmeyi onayla.'
  };
  const oku = k => { try { return JSON.parse(root.localStorage.getItem(k)); } catch { return null; } };
  const yaz = (k, v) => { try { v === null ? root.localStorage.removeItem(k) : root.localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const para = kurus => (kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2 }) + ' TL';
  const tarih = ms => new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  // Yalnız iyzico'nun ödeme sayfasına gidilir.
  const odemeAdresi = u => { try { const x = new URL(u); return x.protocol === 'https:' && /\.(iyzipay|iyzico)\.com$/.test(x.hostname) ? x.href : ''; } catch { return ''; } };
  // Ücretsizde haftada bir görüşme; CV'ye özel görüşme yalnız Pro.
  const izin = ({ acik, pro, alan, hafta, son }) => !acik || pro || (alan !== 'cv' && son !== hafta);

  let c = null, planlar = null;
  const acik = () => !!c?.api;
  const bitis = () => { const h = oku(HAK); return h && h.uid === c.uid() && Number.isFinite(h.bitis) ? h.bitis : 0; };
  const aktif = () => acik() && bitis() > Date.now();
  const mulakat = alan => izin({ acik: acik(), pro: aktif(), alan, hafta: c.hafta(), son: oku(MULAKAT) });
  const mulakatBasladi = () => { if (acik() && !aktif()) yaz(MULAKAT, c.hafta()); };
  const temizle = () => yaz(HAK, null);

  // Hakkı sunucudan okur. Okunamazsa (çevrimdışı) cihazdaki kopya geçerli kalır.
  async function yenile() {
    const u = c.user(), b = c.cloud();
    if (!acik() || !u || u.isAnonymous || !b) return;
    try {
      const d = await b.fs.getDoc(b.fs.doc(b.db, 'hak', u.uid));
      if (c.user() === u) d.exists() && Number.isFinite(d.data().bitis) ? yaz(HAK, { uid: u.uid, bitis: d.data().bitis }) : temizle();
    } catch {}
  }

  const ayarKarti = () => !acik() ? '' : `<section class="sec" aria-labelledby="h-pro"><h2 id="h-pro">Akımlı Pro</h2><p class="note">${aktif() ? `Üyeliğin ${tarih(bitis())} tarihine kadar açık.` : 'Bütün dersler ücretsiz. Pro, sınırsız mülakat görüşmesi açar.'}</p><button type="button" class="btn alt" data-go="pro">${aktif() ? 'Üyeliğimi gör' : 'Pro’yu incele'}</button></section>`;
  const mulakatNotu = alan => !acik() || aktif() ? '' : `<p class="note" id="pronot">${mulakat(alan) ? 'Bu haftaki ücretsiz görüşmen hazır.' : alan === 'cv' ? 'CV’ne özel görüşme Pro üyeliğinde.' : 'Bu haftaki ücretsiz görüşmeni yaptın. Pazartesi yenisi açılır; Pro’da sınır yok.'}</p>`;

  async function ekran(donus) {
    if (!acik()) return c.git('ana');
    const esc = c.esc, app = root.document.getElementById('app'), $ = s => app.querySelector(s), kendi = () => /^#pro(-|$)/.test(root.location.hash) && $('#pro-ek');
    const mesaj = (t, err) => { const m = $('#pro-msj'); if (m) { m.textContent = t; m.classList.toggle('err', !!err); } };
    app.innerHTML = `<main class="scr"><div class="top"><button class="x" data-go="ayarlar" aria-label="Geri">${c.x}</button><p class="kind">Akımlı Pro</p></div>
      <section class="sec"><h1 tabindex="-1">Mülakata sınırsız hazırlan</h1><ul class="pro-l"><li><b>Sınırsız görüntülü mülakat.</b> Ücretsizde haftada bir.</li><li><b>CV’ne özel sorular.</b> CV’n cihazından çıkmaz.</li></ul>
      <p class="note">Dersler, tekrar, Günün Devresi ve arkadaşlar herkes için ücretsiz kalır.</p><p class="note" id="pro-msj" role="status"></p></section><div id="pro-ek"></div></main>`;
    c.odak();
    try { await c.hazir(); await yenile(); } catch {}
    if (!kendi()) return;
    if (donus === 'hata') mesaj('Ödeme tamamlanmadı, kartından para çekilmedi. İstersen yeniden dene.', true);
    if (donus === 'tamam' || donus === 'bekliyor') {
      mesaj('Ödemen kontrol ediliyor…');
      for (let i = 0; i < 6 && !aktif(); i++) { await new Promise(r => setTimeout(r, c.bekle || 2000)); await yenile(); if (!kendi()) return; }
      mesaj(aktif() ? 'Teşekkürler, Pro üyeliğin açıldı.' : 'Ödemen henüz onaylanmadı. Yeniden ödeme yapma: onay gelince üyeliğin kendiliğinden açılır. Bir saat içinde açılmazsa bize yaz.');
      if (!aktif()) return;
    }
    const ek = $('#pro-ek'), durum = aktif() ? `<section class="sec"><h2>Üyeliğin açık</h2><p class="note">Bitiş: <b>${tarih(bitis())}</b>. Kendiliğinden yenilenmez, kartından bir daha para çekilmez.</p></section>` : '';
    // Mağaza kuralı: Android uygulamasında satış ve dışarıya satın alma yönlendirmesi yoktur; web'de alınmış üyelik çalışır.
    if (c.native()) { ek.innerHTML = durum || '<section class="sec"><p class="note">Pro üyeliğin varsa Ayarlar › Hesap’tan aynı Google hesabıyla gir; kendiliğinden açılır.</p></section>'; return; }
    const u = c.user();
    if (!u || u.isAnonymous) {
      ek.innerHTML = '<section class="sec"><h2>Önce Google ile gir</h2><p class="note">Üyelik hesabına bağlanır; telefon değiştirsen de kaybolmaz.</p><div class="gbtn" id="pro-g"></div></section>';
      c.gis($('#pro-g'), 'signin_with', e => { if (!kendi()) return; e ? mesaj('Giriş tamamlanmadı, bir daha dene.', true) : setTimeout(() => kendi() && ekran(), 300); }).catch(() => mesaj('Google’a bağlanılamadı. İnternetini kontrol et.', true));
      return;
    }
    ek.innerHTML = durum; // üyelik bilgisi fiyat listesini beklemez
    try { planlar ||= (await (await root.fetch(c.api + '/planlar')).json()).planlar; if (!planlar.length) throw 0; }
    catch { planlar = null; if (kendi()) { ek.innerHTML = durum; mesaj('Fiyatlar alınamadı. İnternetini kontrol edip yeniden dene.', true); } return; }
    if (!kendi()) return;
    const girdi = (k, ad, ek2) => `<label class="pro-a"><span>${ad}</span><input name="${k}" required ${ek2}></label>`;
    ek.innerHTML = `${durum}<form class="sec" id="pro-f" novalidate><h2>${aktif() ? 'Süreyi uzat' : 'Süre seç'}</h2>
      <fieldset class="pro-p"><legend class="note">Tek ödeme, otomatik yenileme yok. Fiyatlara vergiler dahildir.</legend>${planlar.map((p, i) => `<label><input type="radio" name="plan" value="${esc(p.id)}"${i ? '' : ' checked'}><b>${esc(p.ad)}</b><span>${para(p.kurus)}</span></label>`).join('')}</fieldset>
      <h2>Fatura bilgileri</h2><p class="note">Yalnız ödeme ve fatura için iyzico’ya iletilir; Akımlı’nın veritabanına yazılmaz.</p>
      ${girdi('ad', 'Ad', 'autocomplete="given-name" maxlength="50"')}${girdi('soyad', 'Soyad', 'autocomplete="family-name" maxlength="50"')}${girdi('tel', 'Cep telefonu', 'type="tel" autocomplete="tel" maxlength="20" placeholder="05XX XXX XX XX"')}${girdi('il', 'İl', 'autocomplete="address-level1" maxlength="40"')}${girdi('adres', 'Adres', 'autocomplete="street-address" maxlength="200"')}
      <label class="pro-o"><input type="checkbox" name="onay"><span><a href="kosullar.html" target="_blank" rel="noopener">Ön bilgilendirme ve mesafeli satış sözleşmesini</a> okudum, onaylıyorum. Üyeliğin hemen açılmasını istiyorum; açıldıktan sonra cayma hakkımın olmadığını biliyorum.</span></label>
      <button class="btn" id="pro-ode">Ödemeye geç</button><p class="note err" id="pro-err" role="alert"></p><p class="note">Kart bilgini iyzico’nun sayfasında girersin; Akımlı görmez. 18 yaşından küçüksen velinin izniyle satın al.</p></form>`;
    $('#pro-f').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, d = Object.fromEntries(new root.FormData(f)), b = $('#pro-ode'), err = $('#pro-err');
      const hata = k => { err.textContent = HATA[k] || 'Ödeme sayfası açılamadı. Kartından para çekilmedi, biraz sonra yeniden dene.'; b.disabled = false; b.textContent = 'Ödemeye geç'; if (HATA[k]) f.elements[k]?.focus?.(); };
      d.onay = f.elements.onay.checked; err.textContent = '';
      for (const k of ['ad', 'soyad', 'tel', 'il', 'adres']) if ((d[k] = d[k].trim()).length < (k === 'adres' ? 10 : 2)) return hata(k);
      if (!d.onay) return hata('onay');
      b.disabled = true; b.textContent = 'Ödeme sayfası açılıyor…';
      try {
        const r = await root.fetch(c.api + '/basla', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + await u.getIdToken(true) }, body: JSON.stringify(d) }), j = await r.json();
        const adres = r.ok && odemeAdresi(j.url);
        adres ? c.ac(adres) : hata(j.hata);
      } catch { hata(); }
    };
  }

  return { kur: x => { c = x; }, acik, aktif, mulakat, mulakatBasladi, mulakatNotu, ayarKarti, ekran, yenile, temizle, izin, odemeAdresi, para };
});
