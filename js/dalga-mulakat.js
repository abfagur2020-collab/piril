/**
 * PirilDalga — Dalga şekilli mülakat (#dalga)
 * Her soru üç adımdır: ne olur (yön), neden (gerekçe), şimdi tasarla (kaydırıcılarla hedefi tuttur).
 * Bütün sonuçlar js/scope-sim.js formüllerinden hesaplanır; yönler ve örnek çözümler tests/dalga.mjs içinde doğrulanır.
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilDalga = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var N = 5; // bir görüşmedeki soru
  var ALAN = { karisik: null, guc: ['buck', 'boost', 'onsarj'], motor: ['motor', 'kapi'], analog: ['rc', 'opamp'] };
  var EK = { 'b-f': ['b-f', 'Frekans (fSw)', 50, 400, 2, 100, 0, ' kHz'] };
  var OLCU = { vout: 'Çıkış', di: 'Dalgalanma', ipk: 'Tepe akım', mod: 'Mod', tau: 'Sabit τ', tau5: 'Dolma 5τ', v1: '1τ anında', fc: 'Kesim fc', cikis: 'Çıkış tepesi', ideal: 'İstenen', durum: 'Durum',
    iort: 'Ort. akım', hiz: 'Hız', ortv: 'Ort. gerilim', kalkis: 'Kalkış', gecis: 'Geçiş', dvdt: 'dv/dt', kayip: 'Kayıp', igpk: 'Kapı akımı', t95: '%95 süresi', itepe: 'Tepe akım', enerji: 'Isı' };
  var B = { 'b-vin': 12, 'b-duty': 40, 'b-l': 48, 'b-il': 1, 'b-f': 100 }, R = { 'r-vin': 5, 'r-r': 10, 'r-c': 1 }, O = { 'o-vin': 2, 'o-av': 6, 'o-vcc': 10 };
  function ile(a, b) { return Object.assign({}, a, b); }

  /* s: başlangıç, b: değişen değerler, m: sorulan ölçü, d: 0 artar 1 azalır 2 değişmez, g: ekrandaki ölçüler
   * n: gerekçeler; ilki doğru, yanlışların yanında neden yanlış olduğu yazar.
   * t: tasarım görevi. s başlangıç, k açık kaydırıcılar, c koşullar [ölçü, en az, en çok, metin], ornek örnek çözüm, son: bedeli. */
  var SORU = [
    { id: 'bobin', t: 'buck', ders: '9-1', ad: 'Bobin ve dalgalanma', m: 'di', d: 0, g: ['vout', 'di', 'mod'], s: B, b: { 'b-l': 24 },
      q: 'Bobini 48 µH’den 24 µH’ye indirirsem akım dalgalanması ne olur?',
      n: [['Akımın eğimi V/L’dir. L yarıya inince eğim iki katına çıkar.'],
        ['Bobinin direnci azalır, akım rahat akar.', 'Bu modelde bobinin direnci yok sayılır. Akımın değişme hızını endüktans belirler.'],
        ['Çıkış gerilimi yükselir, akım da onunla artar.', 'Sürekli modda çıkış Vin × D’dir, L’ye bağlı değildir. Ekranda 4,80 V’ta kaldı.']],
      gorev: { q: 'Kartta yer yok, bobin 24 µH kalacak. Dalgalanmayı 0,5 A’e indir, çıkışı koru.', s: ile(B, { 'b-l': 24 }), k: ['b-f', 'b-duty'], c: [['di', 0, 0.5, 'Dalgalanma en çok 0,50 A'], ['vout', 4.7, 4.9, 'Çıkış 4,7–4,9 V']], ornek: { 'b-f': 250 }, son: 'Bedeli var: frekans artınca anahtarlama kaybı ve ısınma artar.' } },
    { id: 'hafif-yuk', t: 'buck', ders: '9-1', ad: 'Hafif yük ve kesintili mod', m: 'vout', d: 0, g: ['vout', 'di', 'mod'], s: B, b: { 'b-il': 0.2 },
      q: 'Yük 1 A’den 0,2 A’e düştü, D sabit. Çıkış gerilimi ne olur?',
      n: [['Bobin akımı her dönemde sıfıra iner. Aynı D artık Vin × D’den yüksek çıkış verir.'],
        ['Yük azalınca bobin direncindeki gerilim düşümü azalır.', 'Bu etki gerçektir ama küçüktür ve burada hesaba katılmaz. Asıl neden kesintili moda geçiş.'],
        ['Denetleyici D’yi artırır.', 'D sabit dedik. Geri besleme olsaydı çıkışı düşürmek için D’yi azaltırdı.']],
      gorev: { q: 'Yük 0,2 A’de de sürekli mod istiyorum. Çıkış değişmesin.', s: ile(B, { 'b-il': 0.2 }), k: ['b-l', 'b-f'], c: [['ccm', 1, 1, 'Mod CCM'], ['vout', 4.7, 4.9, 'Çıkış 4,7–4,9 V']], ornek: { 'b-l': 80 }, son: 'Bedeli var: büyük bobin yer kaplar, yük değişimine yavaş cevap verir.' } },
    { id: 'frekans', t: 'buck', ders: '9-1', ad: 'Anahtarlama frekansı', m: 'di', d: 1, g: ['vout', 'di', 'mod'], s: B, b: { 'b-f': 200 },
      q: 'Frekansı 100 kHz’ten 200 kHz’e çıkardım. Akım dalgalanması ne olur?',
      n: [['Anahtarın açık kalma süresi yarıya iner. Akım yükselmeye daha az vakit bulur.'],
        ['Akımın eğimi yarıya iner.', 'Eğim V/L’dir, frekansla değişmez. Değişen, eğimin sürdüğü zamandır.'],
        ['Çıkış gerilimi düşer, akım da azalır.', 'Çıkış Vin × D’dir. Frekans bu çarpımda yok; ekranda çıkış sabit kaldı.']],
      gorev: { q: 'EMI için frekans 100 kHz kalacak. Giriş 24 V, yük 2 A. Çıkışı 5 V’ta tutup dalgalanmayı 0,6 A’e indir.', s: { 'b-vin': 24, 'b-duty': 21, 'b-l': 22, 'b-il': 2, 'b-f': 100 }, k: ['b-l', 'b-duty'], c: [['di', 0, 0.6, 'Dalgalanma en çok 0,60 A'], ['vout', 4.9, 5.1, 'Çıkış 4,9–5,1 V']], ornek: { 'b-l': 68 }, son: 'Hesap 66,4 µH çıkar; piyasadaki en yakın üst değer 68 µH’dir.' } },
    { id: 'giris', t: 'buck', ders: '9-1', ad: 'Giriş gerilimi ve dalgalanma', m: 'di', d: 0, g: ['vout', 'di', 'mod'], s: B, b: { 'b-vin': 24, 'b-duty': 20 },
      q: 'Giriş 12 V’tan 24 V’a çıktı. Denetleyici D’yi yarıya indirip çıkışı 4,8 V’ta tuttu. Dalgalanma ne olur?',
      n: [['Kapalı kalma süresi uzar. Akım çıkış gerilimiyle daha uzun süre düşer.'],
        ['Çıkış gerilimi de iki katına çıkar.', 'Denetleyici çıkışı sabit tuttu: 24 V × 0,2 = 4,8 V.'],
        ['Yük akımı iki katına çıkar.', 'Çıkış gerilimi ve yük aynı, akımın ortalaması 1 A’de kaldı. Büyüyen yalnız dalgalanma.']],
      gorev: { q: 'Giriş 24 V, yük 2 A. Çıkışı 5 V yap ve tepe akımı 2,4 A’in altında tut.', s: { 'b-vin': 24, 'b-duty': 40, 'b-l': 22, 'b-il': 2, 'b-f': 100 }, k: ['b-duty', 'b-l'], g: ['vout', 'ipk', 'di'], c: [['vout', 4.9, 5.1, 'Çıkış 4,9–5,1 V'], ['ipk', 0, 2.4, 'Tepe akım en çok 2,40 A']], ornek: { 'b-duty': 21, 'b-l': 56 }, son: 'Bobini en yüksek girişe göre seç: dalgalanma orada en büyüktür.' } },
    { id: 'yuk', t: 'buck', ders: '9-1', ad: 'Yük akımı ve doyma', m: 'di', d: 2, g: ['di', 'ipk', 'mod'], s: B, b: { 'b-il': 2 },
      q: 'Yük 1 A’den 2 A’e çıktı. Akım dalgalanması amper olarak ne olur?',
      n: [['Yük ortalamayı kaydırır. Eğimleri gerilimler ve L belirler.'],
        ['Yük büyüyünce dalgalanma da aynı oranda büyür.', 'Amper olarak aynı kaldı. Yüke oranı ise yarıya indi.'],
        ['Çıkış kondansatörü farkı karşılar.', 'Kondansatör çıkış gerilimini düzeltir. Bobin akımının dalgalanmasını bu modelde değiştirmez.']],
      gorev: { q: 'Yük 2,2 A. Bobin 2,5 A’de doyuyor. Tepe akımı 2,4 A’e indir, çıkışı koru.', s: ile(B, { 'b-il': 2.2, 'b-l': 22 }), k: ['b-l', 'b-f'], g: ['vout', 'ipk', 'di'], c: [['ipk', 0, 2.4, 'Tepe akım en çok 2,40 A'], ['vout', 4.7, 4.9, 'Çıkış 4,7–4,9 V']], ornek: { 'b-l': 82 }, son: 'Doyan bobinin endüktansı düşer, akım birden fırlar. Pay bırakmak bu yüzden şarttır.' } },
    { id: 'reset', t: 'rc', ders: '4-2', ad: 'RC gecikmesi', m: 'tau', d: 0, g: ['tau', 'tau5', 'fc'], s: R, b: { 'r-r': 20 },
      q: 'Reset hattındaki RC’de direnci 10 kΩ’dan 20 kΩ’a çıkardım. Zaman sabiti ne olur?',
      n: [['Dolduran akım yarıya iner, aynı yükün birikmesi iki kat sürer.'],
        ['Kondansatörün sığası artar.', 'Sığa parçanın özelliğidir, 1 µF kaldı. Değişen, onu dolduran akım.'],
        ['Kondansatörün son gerilimi yükselir.', 'Son gerilim yine 5 V’tur. Yalnız oraya varış uzadı.']],
      gorev: { q: 'Zaman sabitini 50 ms yap. Sızıntı akımı hata yapmasın diye direnç 20 kΩ’u geçmesin.', s: R, k: ['r-r', 'r-c'], c: [['tau', 0.048, 0.052, 'τ 48–52 ms'], ['r-r', 0, 20, 'R en çok 20 kΩ']], ornek: { 'r-c': 5 }, son: 'Gerçek kartta kondansatör toleransı ±%10–20’dir; gecikmeyi buna göre paylı seç.' } },
    { id: 'giris-tau', t: 'rc', ders: '4-2', ad: 'Zaman sabiti neye bağlı', m: 'tau', d: 2, g: ['tau', 'v1', 'fc'], s: R, b: { 'r-vin': 10 },
      q: 'Girişi 5 V’tan 10 V’a çıkardım. Zaman sabiti ne olur?',
      n: [['Akım iki katına çıkar ama dolacak gerilim de iki katına çıkar.'],
        ['Yüksek gerilim kondansatörü daha hızlı doldurur.', 'Belirli bir gerilime daha erken varır. Son değerin %63’üne varma süresi ise aynıdır.'],
        ['Kondansatör doyar, akım sabit kalır.', 'Kondansatörde böyle bir doyma yok. Akım üstel olarak azalır.']],
      gorev: { q: 'Bunu alçak geçiren filtre yap: kesim 100 Hz olsun. Sürücü zorlanmasın diye direnç en az 10 kΩ.', s: ile(R, { 'r-r': 2 }), k: ['r-r', 'r-c'], g: ['fc', 'tau'], c: [['fc', 95, 105, 'fc 95–105 Hz'], ['r-r', 10, 1e3, 'R en az 10 kΩ']], ornek: { 'r-r': 16, 'r-c': 0.1 }, son: '16 kΩ ve 100 nF 99,5 Hz verir. Küçük kondansatör ucuzdur ama direnç gürültüyü artırır.' } },
    { id: 'filtre', t: 'rc', ders: '4-2', ad: 'Filtre ve oturma süresi', m: 'fc', d: 0, g: ['fc', 'tau', 'tau5'], s: R, b: { 'r-c': 0.5 },
      q: 'ADC girişindeki RC filtrede kondansatörü yarıya indirdim. Kesim frekansı ne olur?',
      n: [['fc = 1 / (2πRC). C yarıya inince fc iki katına çıkar.'],
        ['Zaman sabiti uzar, filtre yavaşlar.', 'Tersi oldu: τ = R × C yarıya indi, filtre hızlandı.'],
        ['Direnç azalır, sinyal rahat geçer.', 'Direnç 10 kΩ kaldı. Değişen kondansatörün tepkisidir.']],
      gorev: { q: 'Sinyal 10 ms’de tam otursun (5τ), ama kesim 200 Hz’i geçmesin.', s: R, k: ['r-r', 'r-c'], g: ['fc', 'tau5'], c: [['tau5', 0, 0.01, '5τ en çok 10 ms'], ['fc', 0, 200, 'fc en çok 200 Hz']], ornek: { 'r-c': 0.1 }, son: 'Hız ile gürültü bastırma çekişir. τ burada 0,8 ile 2 ms arasında kalmalı.' } },
    { id: 'kirpma', t: 'opamp', ders: '6-1', ad: 'Op-amp kırpması', m: 'cikis', d: 2, g: ['ideal', 'cikis', 'durum'], s: O, b: { 'o-vin': 3 },
      q: 'Kazanç 6, besleme ±10 V. Giriş tepesi 2 V’tan 3 V’a çıktı. Çıkış tepesi ne olur?',
      n: [['Çıkış zaten beslemeye dayanmıştı. Daha yukarı çıkacak yeri yok.'],
        ['Geri besleme kazancı düşürür.', 'Kazancı dirençler belirler. Kırpma sırasında döngü kopar, geri besleme düzeltme yapamaz.'],
        ['Op-amp giriş sinyalini sınırlar.', 'Giriş tam geliyor, ince eğriye bak. Düzleşen yalnız çıkış.']],
      gorev: { q: 'Giriş 2 V tepe, besleme ±12 V. Kırpmadan en az 10 V tepe ver.', s: { 'o-vin': 2, 'o-av': 8, 'o-vcc': 12 }, k: ['o-av'], c: [['kirp', 0, 0, 'Kırpma yok'], ['cikis', 10, 12, 'Çıkış tepesi en az 10 V']], ornek: { 'o-av': 5.5 }, son: 'Gerçek op-amp’ın çıkışı beslemenin 1–2 V altında kalabilir. Veri sayfasında çıkış salınımına bak.' } },
    { id: 'besleme', t: 'opamp', ders: '6-1', ad: 'Besleme payı', m: 'cikis', d: 0, g: ['ideal', 'cikis', 'durum'], s: O, b: { 'o-vcc': 15 },
      q: 'Giriş 2 V tepe, kazanç 6. Beslemeyi ±10 V’tan ±15 V’a çıkardım. Çıkış tepesi ne olur?',
      n: [['İstenen 12 V artık beslemenin altında kalıyor, tepe tam çıkıyor.'],
        ['Besleme artınca kazanç artar.', 'Kazanç yine 6. Önceden 12 V isteniyordu, 10 V’ta kesiliyordu.'],
        ['Op-amp hızlanır, tepeye yetişir.', 'Hız sınırı (slew rate) ayrı bir konudur. Burada tepeyi besleme kesiyordu.']],
      gorev: { q: 'Sensör 0,8 V tepe veriyor, besleme ±5 V. Tepe en az 4 V olsun, beslemeye 0,5 V pay kalsın.', s: { 'o-vin': 0.8, 'o-av': 10, 'o-vcc': 5 }, k: ['o-av'], c: [['cikis', 4, 4.5, 'Çıkış tepesi 4,0–4,5 V']], ornek: { 'o-av': 5.5 }, son: 'Kazanç sınırı 4,5 / 0,8 = 5,6’dır. Sensör beklenenden büyük sinyal verirse bu pay seni korur.' } }
  ];

  function ayarBul(t, k) { var S = root.PirilScope; return EK[k] || (S.DEVRE[t] ? S.DEVRE[t].ayar : S.AYAR[t]).find(function (a) { return a[0] === k; }); }
  // Koşullarda kullanılan ham değerler (yuvarlanmış ekran metni değil)
  function olc(t, v) {
    var S = root.PirilScope, r;
    if (S.DEVRE[t]) return ile(v, S.DEVRE[t].hesap(v));
    if (t === 'buck') { r = S.calcBuck(v['b-vin'], v['b-duty'], v['b-f'], v['b-l'], v['b-il']); return ile(v, { vout: r.vout, di: r.deltaIL, ipk: r.iPeak, ccm: r.ccm ? 1 : 0 }); }
    if (t === 'rc') { r = S.calcRcStep(v['r-vin'], v['r-r'] * 1000, v['r-c'], 10); return ile(v, { tau: r.tau, tau5: r.fiveTau, fc: r.fc }); }
    r = S.calcOpAmpClip(v['o-vin'], v['o-av'], v['o-vcc'], 16); return ile(v, { cikis: Math.abs(r.voutPeak), kirp: r.clipped ? 1 : 0 });
  }
  function kosullar(soru, v) { var o = olc(soru.t, v); return soru.gorev.c.map(function (c) { return o[c[0]] >= c[1] - 1e-9 && o[c[0]] <= c[2] + 1e-9; }); }
  function karistir(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  /* Yakında sorulan en sona kalır (son: en yeni başta). Karışıkta sıra güç, motor, analog, güç, motor; aynı devre üst üste gelmez. */
  function sec(son, alan) {
    son = son || [];
    var sira = ALAN[alan] ? [alan, alan, alan, alan, alan] : ['guc', 'motor', 'analog', 'guc', 'motor'], secilen = [];
    sira.forEach(function (a) {
      var onceki = secilen.length ? secilen[secilen.length - 1].t : '', aday = karistir(SORU.filter(function (s) { return ALAN[a].indexOf(s.t) >= 0 && secilen.indexOf(s) < 0; }));
      var yas = function (s) { var k = son.indexOf(s.id); return k < 0 ? 0 : son.length - k; }; // 0: hiç sorulmadı
      aday.sort(function (x, y) { return yas(x) - yas(y) || (x.t === onceki) - (y.t === onceki); });
      secilen.push(aday[0]);
    });
    return secilen;
  }

  // Son sorulanlar yalnız bu cihazda durur; kayıt bozuk ya da kapalıysa bellekten sürer.
  var YER = 'piril-dalga', bellek = [];
  function sonlar() { try { var x = JSON.parse(root.localStorage.getItem(YER)); return Array.isArray(x) ? x.filter(function (i) { return typeof i === 'string'; }) : bellek; } catch (_) { return bellek; } }
  function sonYaz(ids) { bellek = ids.concat(sonlar().filter(function (i) { return ids.indexOf(i) < 0; })).slice(0, SORU.length); try { root.localStorage.setItem(YER, JSON.stringify(bellek)); } catch (_) {} }
  /* app: ana kap · c: {esc, x, buzz, ders(id) → ad, alan, bitti()} */
  function ekran(app, c) {
    var S = root.PirilScope, UI = root.PirilTools, sorular = sec(sonlar(), c.alan), no = 0, sonuc = [], val = {}, eski = null, bekler = 0, yurur = 0, ekranCiz;
    var sakin = root.matchMedia ? root.matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
    sonYaz(sorular.map(function (s) { return s.id; }).reverse());
    app.innerHTML = '<main class="scr dm"><div class="top"><button class="x" data-go="mulakat-sim" aria-label="Geri">' + c.x + '</button><div class="bar" role="progressbar" aria-label="Görüşme ilerlemesi" aria-valuemin="0" aria-valuemax="' + N + '"><i></i></div><p class="kind" data-dm-no></p></div>'
      + '<h1 class="dm-ad" tabindex="-1"></h1><div class="dm-ust"><div class="ps-screen">' + S.svgHTML() + '</div><dl class="ps-metrics" data-dm-olc></dl></div><section class="dm-kart" data-dm-kart></section></main>';
    var bul = function (q) { return app.querySelector(q); }, hepsi = function (q) { return Array.prototype.slice.call(app.querySelectorAll(q)); }, kart = bul('[data-dm-kart]'), svg = bul('[data-ps-svg]');
    var esc = c.esc;

    function ciz() {
      bekler = 0;
      if (!svg.isConnected) return;
      var m = ekranCiz(sorular[no].t, val, eski).m;
      hepsi('[data-dm-m]').forEach(function (e) { var t = m[e.getAttribute('data-dm-m')]; if (e.textContent !== t) e.textContent = t; });
    }
    function iste() { if (!bekler) bekler = root.requestAnimationFrame(ciz); }
    function olculer(g, vurgu) { bul('[data-dm-olc]').innerHTML = g.map(function (k) { return '<div' + (k === vurgu ? ' class="bak"' : '') + '><dt>' + OLCU[k] + '</dt><dd data-dm-m="' + k + '"></dd></div>'; }).join(''); }
    function kur(v) { root.cancelAnimationFrame(yurur); val = ile(v); eski = null; ekranCiz = S.ekranKur(svg, iste, sakin); }
    // Adım değişince yeni kart görünür kalsın, ekran okuyucu yeni soruyu duysun.
    function yaz(html, odak) {
      kart.innerHTML = html;
      kart.classList.remove('dm-gir'); void kart.offsetWidth; kart.classList.add('dm-gir');
      var o = kart.querySelector(odak || '.dm-q'); if (o) o.focus({ preventScroll: true });
    }
    function goster() { var d = kart.querySelector('.btn'); if (d && d.scrollIntoView) d.scrollIntoView({ block: 'nearest', behavior: sakin.matches ? 'auto' : 'smooth' }); }
    function baslik(adim, ad) { return '<p class="dm-adim"><b>' + adim + '/3</b> ' + ad + '</p>'; }

    function soru() {
      var s = sorular[no], bar = bul('.bar');
      sonuc.push({ s: s, yon: 0, neden: 0, tasarim: 0 });
      bul('[data-dm-no]').textContent = (no + 1) + ' / ' + N; bar.setAttribute('aria-valuenow', no); bar.firstChild.style.width = no / N * 100 + '%';
      bul('.dm-ad').textContent = s.ad;
      kur(s.s); olculer(s.g); ciz(); root.scrollTo(0, 0);
      yaz(baslik(1, 'Ne olur?') + '<p class="dm-q" tabindex="-1">' + esc(s.q) + '</p><div class="ps-sec">' + S.YON.map(function (y, k) { return '<button type="button" data-dm-y="' + k + '">' + y + '</button>'; }).join('') + '</div>');
      hepsi('[data-dm-y]').forEach(function (b, k) { b.onclick = function () { yon(k); }; });
    }
    // Cevap verilince değer kendi yürür; eski eğri kesik çizgi olarak kalır.
    function yon(k) {
      var s = sorular[no], ok = k === s.d, t0 = 0, a = ile(s.s);
      hepsi('[data-dm-y]').forEach(function (b, i) { b.disabled = true; b.className = i === s.d ? 'iyi' : i === k ? 'kotu' : ''; });
      sonuc[no].yon = ok ? 1 : 0; c.buzz(ok ? 'correct' : 'wrong');
      eski = a; olculer(s.g, s.m);
      function bitti() { val = ile(s.s, s.b); iste(); }
      if (sakin.matches) bitti();
      else yurur = root.requestAnimationFrame(function f(now) {
        if (!svg.isConnected) return;
        t0 = t0 || now; var u = Math.min(1, (now - t0) / 1100), y = u * u * (3 - 2 * u);
        if (u >= 1) return bitti();
        Object.keys(s.b).forEach(function (x) { val[x] = a[x] + (s.b[x] - a[x]) * y; }); ciz(); yurur = root.requestAnimationFrame(f);
      });
      ciz();
      kart.insertAdjacentHTML('beforeend', '<p class="dm-son' + (ok ? ' iyi' : '') + '" role="status">' + (ok ? 'Doğru.' : 'Cevap: ' + S.YON[s.d].toLocaleLowerCase('tr') + '.') + ' Kesik çizgi eski eğri.</p><button type="button" class="btn" data-dm-ileri>Peki neden?</button>');
      bul('[data-dm-ileri]').onclick = neden; goster();
    }
    function neden() {
      var s = sorular[no], sira = karistir([0, 1, 2]);
      yaz(baslik(2, 'Neden?') + '<p class="dm-q" tabindex="-1">Önce sesli açıkla, sonra en yakın gerekçeyi seç.</p><div class="dm-ned">' + sira.map(function (i) { return '<button type="button" data-dm-n="' + i + '">' + esc(s.n[i][0]) + '</button>'; }).join('') + '</div>');
      hepsi('[data-dm-n]').forEach(function (b) {
        b.onclick = function () {
          var i = +b.getAttribute('data-dm-n');
          hepsi('[data-dm-n]').forEach(function (x) { x.disabled = true; x.className = x.getAttribute('data-dm-n') === '0' ? 'iyi' : x === b ? 'kotu' : ''; });
          sonuc[no].neden = i ? 0 : 1; c.buzz(i ? 'wrong' : 'correct');
          kart.insertAdjacentHTML('beforeend', '<p class="dm-son' + (i ? '' : ' iyi') + '" role="status">' + (i ? esc(s.n[i][1]) : 'Doğru gerekçe.') + '</p><button type="button" class="btn" data-dm-ileri>Şimdi tasarla</button>');
          bul('[data-dm-ileri]').onclick = tasarla; goster();
        };
      });
      root.scrollTo(0, 0);
    }
    function tasarla() {
      var s = sorular[no], g = s.gorev, deneme = 0, ayar = g.k.map(function (k) { return ayarBul(s.t, k); });
      kur(g.s); olculer(g.g || s.g); ciz();
      yaz(baslik(3, 'Şimdi tasarla') + '<p class="dm-q" tabindex="-1">' + esc(g.q) + '</p><ul class="dm-kos">' + g.c.map(function (x) { return '<li><i aria-hidden="true"></i><span>' + esc(x[3]) + '</span><small></small></li>'; }).join('') + '</ul>'
        + ayar.map(function (a) { return '<div class="sl ps-sl"><span>' + a[1] + '</span><b data-dm-v="' + a[0] + '"></b><div class="slr"><button type="button" class="adm" data-adm="-1" aria-label="' + a[1] + ': bir adım azalt">−</button><input type="range" aria-label="' + a[1] + '" min="' + a[2] + '" max="' + a[3] + '" step="' + a[4] + '" value="' + g.s[a[0]] + '" data-dm-in="' + a[0] + '"><button type="button" class="adm" data-adm="1" aria-label="' + a[1] + ': bir adım artır">+</button></div></div>'; }).join('')
        + '<p class="dm-son" role="status" data-dm-msj>Hedefi tutturunca kontrol et. İki hakkın var.</p><button type="button" class="btn" data-dm-kontrol>Kontrol et</button>');
      root.scrollTo(0, 0);
      function isaret(ok) { hepsi('.dm-kos li').forEach(function (li, i) { li.className = ok ? ok[i] ? 'iyi' : 'kotu' : ''; li.querySelector('small').textContent = ok ? ok[i] ? 'tamam' : 'tutmadı' : ''; }); }
      ayar.forEach(function (a) {
        var i = bul('[data-dm-in="' + a[0] + '"]');
        function al() { val[a[0]] = +i.value; var m = S.yazi(val[a[0]], a[6]) + a[7]; if (a[8]) m = a[8] + m; bul('[data-dm-v="' + a[0] + '"]').textContent = m; i.setAttribute('aria-valuetext', m); UI.dolgu(i); }
        i.addEventListener('input', function () { al(); isaret(); iste(); }); al();
      });
      function bitir(m, iyi) {
        hepsi('[data-dm-in],.dm .adm').forEach(function (x) { x.disabled = true; });
        var e = bul('[data-dm-msj]'); e.classList.toggle('iyi', iyi); e.textContent = m + ' ' + g.son;
        var d = bul('[data-dm-kontrol]'); d.removeAttribute('data-dm-kontrol'); d.setAttribute('data-dm-ileri', ''); d.textContent = no + 1 < N ? 'Sonraki soru' : 'Karneni gör';
        d.onclick = function () { no++; no < N ? soru() : karne(); }; goster();
      }
      bul('[data-dm-kontrol]').onclick = function () {
        var ok = kosullar(s, val), tam = ok.every(Boolean);
        deneme++; isaret(ok); c.buzz(tam ? 'correct' : 'wrong');
        if (tam) { sonuc[no].tasarim = deneme === 1 ? 1 : 0.5; return bitir('Tuttu.', true); }
        if (deneme === 1) { bul('[data-dm-msj]').textContent = 'Henüz değil. İşaretli koşulu düzelt, bir hakkın daha var.'; return; }
        Object.keys(g.ornek).forEach(function (k) { var i = bul('[data-dm-in="' + k + '"]'); i.value = g.ornek[k]; i.dispatchEvent(new Event('input')); });
        g.k.forEach(function (k) { if (!(k in g.ornek)) { var i = bul('[data-dm-in="' + k + '"]'); i.value = g.s[k]; i.dispatchEvent(new Event('input')); } });
        isaret(kosullar(s, val)); bitir('Örnek çözüm ekranda.', false);
      };
    }
    function karne() {
      root.cancelAnimationFrame(yurur); if (c.bitti) c.bitti();
      var top = function (k) { return sonuc.reduce(function (a, r) { return a + r[k]; }, 0); }, y = top('yon'), n = top('neden'), t = top('tasarim'), puan = Math.round((y + n + t) / (N * 3) * 100);
      var zayif = [['yon', y, 'Önce formülü yaz, sonra değişeni bul: hangi değer arttı, hangisi sabit kaldı?'], ['neden', n, 'Yönü biliyorsan da gerekçeyi bir cümleyle söylemeyi çalış. Mülakatta puan orada.'], ['tasarim', t, 'Kaydırıcıya dokunmadan önce hedef değeri kâğıtta hesapla.']].sort(function (a, b) { return a[1] - b[1]; })[0];
      var satir = function (ad, v) { return '<div class="dm-top"><span>' + ad + '</span><b>' + String(v).replace('.', ',') + ' / ' + N + '</b><div class="bar" aria-hidden="true"><i style="width:' + v / N * 100 + '%"></i></div></div>'; };
      app.innerHTML = '<main class="scr dm"><div class="top"><button class="x" data-go="mulakat-sim" aria-label="Kapat">' + c.x + '</button><p class="kind">Dalga şekilli mülakat</p></div><section class="sec"><h1 tabindex="-1">Karnen: %' + puan + '</h1>'
        + satir('Ne olur?', y) + satir('Neden?', n) + satir('Tasarım', t) + '<p class="note">' + (puan === 100 ? 'Hepsi doğru. Şimdi aynı cevapları ekrana bakmadan anlatmayı dene.' : zayif[2]) + '</p>'
        + '<h2>Sorular</h2><ul class="dm-liste">' + sonuc.map(function (r) { var p = r.yon + r.neden + r.tasarim; return '<li><div><b>' + esc(r.s.ad) + '</b><small>' + String(p).replace('.', ',') + ' / 3</small></div>' + (p < 3 ? '<button type="button" class="dm-ders" data-go="ref-' + r.s.ders + '" aria-label="' + esc(r.s.ad + ' için konu: ' + c.ders(r.s.ders)) + '">' + esc(c.ders(r.s.ders)) + '</button>' : '') + '</li>'; }).join('') + '</ul>'
        + '<div class="bts"><button type="button" class="btn" data-dm-yeni>Yeni görüşme</button><button type="button" class="btn alt" data-go="mulakat-sim">Mülakat odasına dön</button></div></section></main>';
      bul('[data-dm-yeni]').onclick = function () { ekran(app, c); };
      root.scrollTo(0, 0); bul('h1').focus({ preventScroll: true });
    }
    soru();
  }
  return { N: N, SORU: SORU, OLCU: OLCU, ALAN: ALAN, ayarBul: ayarBul, olc: olc, kosullar: kosullar, sec: sec, ekran: ekran };
}));
