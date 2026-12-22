/**
 * PirilScope — Canlı SVG Mini Osiloskop & Dalga Şekli Simülatörü (Hafta 3 / P1-P2)
 * Buck Dönüştürücü (CCM/DCM), RC Basamak Yanıtı ve Op-Amp Kırpma (Clipping) laboratuvarı.
 */
(function (root) {
  'use strict';

  function clamp(val, min, max) {
    var n = Number(val);
    if (!isFinite(n)) return min;
    return n < min ? min : (n > max ? max : n);
  }
  function round(val, digits) {
    var p = Math.pow(10, digits == null ? 3 : digits);
    return Math.round(val * p) / p;
  }

  function calcBuck(vin, dutyPct, fKhz, lUh, iLoadA) {
    var vIn = Math.max(0, Number(vin) || 0);
    var dPct = clamp(dutyPct, 5, 95);
    var D = dPct / 100;
    var fK = Math.max(1, Number(fKhz) || 1);
    var fSw = fK * 1e3;
    var lMicro = Math.max(1, Number(lUh) || 1);
    var L = lMicro * 1e-6;
    var iLoad = Math.max(0.05, Number(iLoadA) || 0.05);

    var vout = vIn * D;
    var deltaIL = ((vIn - vout) * D) / (fSw * L);
    var ccm = iLoad >= deltaIL / 2;
    // DCM: çıkış Vin·D'nin üstüne çıkar. Vout = Vin / (1 + 2·L·fSw·Iyük / (D²·Vin)); sınırda iki formül eşittir.
    if (!ccm) { vout = vIn / (1 + (2 * L * fSw * iLoad) / (D * D * vIn)); deltaIL = ((vIn - vout) * D) / (fSw * L); }
    var iMin = ccm ? Math.max(0, iLoad - deltaIL / 2) : 0;
    var iPeak = ccm ? (iLoad + deltaIL / 2) : deltaIL;

    var cycles = 3, periodUs = 1e6 / fSw, samplesPerCycle = 32, points = [];
    var d2 = ccm ? (1 - D) : (iPeak > 0 && vout > 0 ? Math.min(1 - D, (L * iPeak * fSw) / vout) : 0);
    for (var c = 0; c < cycles; c++) {
      for (var s = 0; s <= samplesPerCycle; s++) {
        var frac = s / samplesPerCycle;
        var iL, vSw;
        if (frac <= D) {
          iL = iMin + (iPeak - iMin) * (frac / D);
          vSw = vIn;
        } else if (ccm) {
          iL = iPeak - (iPeak - iMin) * ((frac - D) / (1 - D));
          vSw = 0;
        } else {
          var off = frac - D;
          if (d2 > 0 && off <= d2) { iL = iPeak * (1 - off / d2); vSw = 0; }
          else { iL = 0; vSw = vout; }
        }
        points.push({ tUs: round((c + frac) * periodUs, 3), iL: round(Math.max(0, iL), 3), vSw: round(vSw, 2) });
      }
    }
    return {
      vin: vIn, dutyPct: dPct, duty: round(D, 3), fKhz: fK, lUh: lMicro, iLoadA: iLoad,
      vout: round(vout, 2), deltaIL: round(deltaIL, 3), ccm: ccm, mode: ccm ? 'CCM' : 'DCM',
      iPeak: round(iPeak, 3), iMin: round(iMin, 3), periodUs: round(periodUs, 2), points: points
    };
  }

  function calcRcStep(vin, rOhm, cUf, sampleCount) {
    var vIn = Math.max(0.5, Number(vin) || 0.5);
    var R = Math.max(10, Number(rOhm) || 10);
    var cMicro = Math.max(0.001, Number(cUf) || 0.001);
    var C = cMicro * 1e-6;
    var count = typeof sampleCount === 'number' && sampleCount >= 10 ? Math.floor(sampleCount) : 80;
    var tau = R * C, fiveTau = 5 * tau, fc = 1 / (2 * Math.PI * tau);
    var points = [];
    for (var i = 0; i <= count; i++) {
      var t = (fiveTau * i) / count;
      points.push({ t: t, tMs: round(t * 1000, 3), vc: round(vIn * (1 - Math.exp(-t / tau)), 3) });
    }
    return { vin: vIn, rOhm: R, cUf: cMicro, tau: tau, tauMs: round(tau * 1000, 3), fiveTau: fiveTau, fiveTauMs: round(fiveTau * 1000, 3), fc: round(fc, 2), points: points };
  }

  function calcOpAmpClip(vinPeak, gain, vcc, sampleCount) {
    var vInPk = Math.max(0.1, Number(vinPeak) || 0.1);
    var av = Number(gain); if (!isFinite(av)) av = 1;
    var vRail = Math.max(1, Math.abs(Number(vcc) || 1));
    var count = typeof sampleCount === 'number' && sampleCount >= 16 ? Math.floor(sampleCount) : 96;
    var voutIdealPeak = vInPk * av;
    var clipped = Math.abs(voutIdealPeak) > vRail;
    var voutPeak = clipped ? (voutIdealPeak < 0 ? -vRail : vRail) : voutIdealPeak;
    var points = [];
    for (var i = 0; i <= count; i++) {
      var ph = (i / count) * 4 * Math.PI;
      var vin = vInPk * Math.sin(ph);
      var vIdeal = vin * av;
      var vOut = clamp(vIdeal, -vRail, vRail);
      points.push({ phase: round(ph, 3), vin: round(vin, 3), vIdeal: round(vIdeal, 3), vOut: round(vOut, 3), isClipped: Math.abs(vIdeal) > vRail });
    }
    return { vinPeak: vInPk, gain: av, vcc: vRail, voutIdealPeak: round(voutIdealPeak, 2), voutPeak: round(voutPeak, 2), clipped: clipped, points: points };
  }

  /* ---------- Arayüz ----------
   * SVG öğeleri bir kez kurulur; kaydırırken yalnız nitelikleri ve metinleri değişir, kare başına en çok bir çizim. Yerleşim değerden bağımsızdır. */
  var W = 360, H = 200, SEKME = [['buck', 'Buck akım'], ['rc', 'RC basamak'], ['opamp', 'Op-amp']];
  var AYAR = {
    buck: [['b-vin', 'Giriş (Vin)', 5, 48, 0.2, 12, 1, ' V'], ['b-duty', 'Görev oranı (D)', 10, 90, 0.5, 40, 1, '', '%'], ['b-l', 'Bobin (L)', 10, 220, 1, 47, 0, ' µH'], ['b-il', 'Yük akımı', 0.2, 3, 0.02, 1, 2, ' A']],
    rc: [['r-vin', 'Giriş (Vin)', 1, 15, 0.1, 5, 1, ' V'], ['r-r', 'Direnç (R)', 1, 100, 0.5, 10, 1, ' kΩ'], ['r-c', 'Kondansatör (C)', 0.1, 10, 0.05, 1, 2, ' µF']],
    opamp: [['o-vin', 'Giriş tepe', 0.5, 5, 0.05, 1.5, 2, ' V'], ['o-av', 'Kazanç (Av)', 1, 15, 0.1, 6, 1, '×'], ['o-vcc', 'Besleme (±Vcc)', 3, 15, 0.1, 10, 1, ' V']]
  };
  var OLCU = {
    buck: [['vout', 'Çıkış (Vout)'], ['di', 'Dalgalanma ΔIL'], ['ipk', 'Tepe akım'], ['mod', 'Mod']],
    rc: [['tau', 'Zaman sabiti τ'], ['tau5', 'Tam dolma 5τ'], ['v1', '1τ anında'], ['fc', 'Kesim fc']],
    opamp: [['ideal', 'İdeal tepe'], ['cikis', 'Gerçek tepe'], ['sinir', 'Kırpmasız kazanç'], ['durum', 'Durum']]
  };
  /* Önce tahmin et, sonra gör: tek değer a'dan b'ye gider, m ölçüsü ne olur? d: 0 artar, 1 azalır, 2 değişmez (testte hesapla doğrulanır). */
  var YON = ['Artar', 'Azalır', 'Değişmez'];
  var TAHMIN = {
    buck: [
      { q: 'Bobini iki katına çıkarırsan dalgalanma ne olur?', s: { 'b-vin': 12, 'b-duty': 40, 'b-l': 47, 'b-il': 1 }, k: 'b-l', b: 94, m: 'di', d: 1, e: 'Akımın hızı V/L’dir. L iki katına çıkınca akım yarı hızla değişir, dalgalanma yarıya iner.' },
      { q: 'Yük akımı 1 A’den 2 A’e çıkarsa dalgalanma ne olur?', s: { 'b-vin': 12, 'b-duty': 40, 'b-l': 47, 'b-il': 1 }, k: 'b-il', b: 2, m: 'di', d: 2, e: 'Dalgalanmayı gerilimler, L, D ve frekans belirler. Yük yalnız ortalamayı yukarı taşır.' },
      { q: 'D %20’den %50’ye çıkarsa dalgalanma ne olur?', s: { 'b-vin': 12, 'b-duty': 20, 'b-l': 47, 'b-il': 1 }, k: 'b-duty', b: 50, m: 'di', d: 0, e: 'Dalgalanma D × (1 − D) ile orantılıdır. Bu çarpım en büyük değerini %50’de alır.' },
      { q: 'Yük 1 A’den 0,2 A’e düşerse çıkış gerilimi ne olur?', s: { 'b-vin': 12, 'b-duty': 40, 'b-l': 47, 'b-il': 1 }, k: 'b-il', b: 0.2, m: 'vout', d: 0, e: 'Yük, dalgalanmanın yarısının altına indi: kesintili mod. D sabit kalırsa çıkış yükselir.' }],
    rc: [
      { q: 'Direnci iki katına çıkarırsan τ ne olur?', s: { 'r-vin': 5, 'r-r': 10, 'r-c': 1 }, k: 'r-r', b: 20, m: 'tau', d: 0, e: 'τ = R × C. Direnç büyüyünce dolduran akım azalır, dolma süresi iki katına çıkar.' },
      { q: 'Giriş 5 V’tan 10 V’a çıkarsa τ ne olur?', s: { 'r-vin': 5, 'r-r': 10, 'r-c': 1 }, k: 'r-vin', b: 10, m: 'tau', d: 2, e: 'Son gerilim değişir, %63’üne varma süresi değişmez. τ yalnız R ve C’ye bağlıdır.' },
      { q: 'Kondansatörü yarıya indirirsen kesim frekansı ne olur?', s: { 'r-vin': 5, 'r-r': 10, 'r-c': 1 }, k: 'r-c', b: 0.5, m: 'fc', d: 0, e: 'fc = 1 / (2πRC). C yarıya inince kesim frekansı iki katına çıkar.' }],
    opamp: [
      { q: 'Giriş tepesi 2 V’tan 3 V’a çıkarsa gerçek çıkış tepesi ne olur?', s: { 'o-vin': 2, 'o-av': 6, 'o-vcc': 10 }, k: 'o-vin', b: 3, m: 'cikis', d: 2, e: 'Çıkış zaten beslemeye dayanmıştı. Tepe aynı kalır, yalnız düz kısım uzar.' },
      { q: 'Besleme ±10 V’tan ±15 V’a çıkarsa çıkış tepesi ne olur?', s: { 'o-vin': 2, 'o-av': 6, 'o-vcc': 10 }, k: 'o-vcc', b: 15, m: 'cikis', d: 0, e: 'Kırpma kalktı: 2 V × 6 = 12 V artık beslemenin altında, tepe tam çıkıyor.' },
      { q: 'Giriş tepesi 1 V’tan 2 V’a çıkarsa kırpmasız en büyük kazanç ne olur?', s: { 'o-vin': 1, 'o-av': 4, 'o-vcc': 10 }, k: 'o-vin', b: 2, m: 'sinir', d: 1, e: 'En büyük kazanç = Vcc / giriş tepesi. Giriş iki katına çıkınca sınır yarıya iner.' }]
  };
  function yazi(v, d) { return Number(v).toFixed(d).replace('.', ','); }
  // Osiloskop kademesi: x'i içine alan en küçük 1-2-5 değeri
  function kademe(x) { var u = Math.pow(10, Math.floor(Math.log10(x))), m = x / u; return cleanUp((m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * u); }
  function cleanUp(x) { return Number(x.toPrecision(6)); }
  function sure(s) { return s >= 1 ? yazi(s, 2) + ' s' : s >= 0.1 ? yazi(s * 1e3, 0) + ' ms' : s >= 1e-3 ? yazi(s * 1e3, 1) + ' ms' : yazi(s * 1e6, 0) + ' µs'; }

  function gridPath() {
    var d = '';
    for (var c = 1; c < 10; c++) d += 'M' + W * c / 10 + ' 0V' + H;
    for (var r = 1; r < 6; r++) d += 'M0 ' + round(H * r / 6, 1) + 'H' + W;
    return d;
  }
  function yol(ps) { return ps.map(function (p, i) { return (i ? 'L' : 'M') + round(p[0], 1) + ' ' + round(p[1], 1); }).join(''); }

  /* Bir devrenin ekrandaki hâli. Yalnız hesap yapar: Cep Araçları'ndaki osiloskop ve dalga şekilli mülakat (js/dalga-mulakat.js) aynı çizimi kullanır.
   * tepeler: ölçeğe sığması gereken büyüklükler. o: {anahtar: {v: o anki ölçek, h: hedef kademe}} */
  function buckHesap(val) { return calcBuck(val['b-vin'], val['b-duty'], val['b-f'] || 100, val['b-l'], val['b-il']); }
  var DEVRE = {}; // ek devreler (js/dalga-devre.js): {hesap, tepe, sahne, ayar}
  function tepeler(t, val) {
    if (DEVRE[t]) return DEVRE[t].tepe(val);
    if (t === 'buck') return { buck: buckHesap(val).iPeak };
    if (t === 'rc') return { rct: calcRcStep(val['r-vin'], val['r-r'] * 1000, val['r-c'], 10).fiveTau, rcv: val['r-vin'] };
    return { op: val['o-vcc'] * 1.15 };
  }
  function sahne(t, val, o) {
    var i, c, s;
    if (DEVRE[t]) return DEVRE[t].sahne(val, o);
    if (t === 'buck') {
      var b = buckHesap(val), D = val['b-duty'] / 100, ccm = b.mode === 'CCM', imin = ccm ? 2 * val['b-il'] - b.iPeak : 0;
      var d2 = ccm ? 1 - D : Math.min(1 - D, (2 * val['b-il']) / b.iPeak - D), T = W / 3, A = [], B = [];
      s = o.buck;
      var yi = function (v) { return 128 - v / s.v * 100; }, yv = function (v) { return 188 - v / val['b-vin'] * 36; };
      for (c = 0; c < 3; c++) {
        var x = c * T;
        A.push([x, yi(imin)], [x + D * T, yi(b.iPeak)], [x + (D + d2) * T, yi(imin)]); B.push([x, yv(0)], [x, yv(val['b-vin'])], [x + D * T, yv(val['b-vin'])], [x + D * T, yv(0)], [x + (D + d2) * T, yv(0)]);
        if (!ccm) { A.push([x + T, yi(0)]); B.push([x + (D + d2) * T, yv(b.vout)], [x + T, yv(b.vout)], [x + T, yv(0)]); }
      }
      return { a: yol(A), b: yol(B), l1: 'M0 ' + round(yi(val['b-il']), 1) + 'H' + W, l2: '', n: null, kirp: false, y2: 146,
        t1: 'Bobin akımı · ekran 0–' + String(s.h).replace('.', ',') + ' A', t2: 'Anahtar gerilimi' + (val['b-f'] ? ' · 3 dönem ' + yazi(3000 / val['b-f'], 1) + ' µs' : ''),
        m: { vout: yazi(b.vout, 2) + ' V', di: yazi(b.deltaIL, 2) + ' A', ipk: yazi(b.iPeak, 2) + ' A', mod: b.mode }, gecis: b.mode,
        not: ccm ? 'Sürekli mod: bobin akımı sıfıra inmez. Çıkış, giriş çarpı D’dir.' : 'Kesintili mod: akım her dönemde sıfıra iner. Çıkış, Vin × D’den yüksektir.' };
    }
    if (t === 'rc') {
      var v = val['r-vin'], r = calcRcStep(v, val['r-r'] * 1000, val['r-c'], 10), P = [], z = o.rct;
      s = o.rcv;
      var yr = function (q) { return 180 - q / s.v * 150; };
      for (i = 0; i <= 90; i++) P.push([W * i / 90, yr(v * (1 - Math.exp(-(z.v * i / 90) / r.tau)))]);
      var xt = W * r.tau / z.v;
      return { a: yol(P), b: 'M0 180H0V' + round(yr(v), 1) + 'H' + W, l1: 'M' + round(xt, 1) + ' 24V180', l2: '', n: [round(xt, 1), round(yr(v * 0.632), 1)], kirp: false, y2: H - 8,
        t1: 'Kondansatör gerilimi · ekran 0–' + String(s.h).replace('.', ',') + ' V', t2: 'Ekran genişliği ' + sure(z.h),
        m: { tau: sure(r.tau), tau5: sure(r.fiveTau), v1: yazi(v * 0.632, 2) + ' V', fc: r.fc >= 100 ? yazi(r.fc, 0) + ' Hz' : yazi(r.fc, 2) + ' Hz' },
        not: 'Sarı nokta 1τ: gerilim son değerin %63’üne ulaşır. 5τ sonunda dolmuş sayılır.' };
    }
    var vi = val['o-vin'], av = val['o-av'], vcc = val['o-vcc'], op = calcOpAmpClip(vi, av, vcc, 16), G = [], C = [];
    s = o.op;
    var yo = function (q) { return 100 - q / s.v * 84; };
    for (i = 0; i <= 120; i++) { var g = vi * Math.sin(i / 120 * 4 * Math.PI); G.push([W * i / 120, yo(g)]); C.push([W * i / 120, yo(clamp(g * av, -vcc, vcc))]); }
    return { a: yol(C), b: yol(G), l1: 'M0 ' + round(yo(vcc), 1) + 'H' + W, l2: 'M0 ' + round(yo(-vcc), 1) + 'H' + W, n: null, kirp: op.clipped, y2: H - 8,
      t1: 'Ekran ±' + String(s.h).replace('.', ',') + ' V', t2: 'İnce: giriş · kalın: çıkış',
      m: { ideal: '±' + yazi(vi * av, 1) + ' V', cikis: '±' + yazi(Math.min(vi * av, vcc), 1) + ' V', sinir: 'en çok ' + yazi(vcc / vi, 1) + '×', durum: op.clipped ? 'Kırpılıyor' : 'Doğrusal' }, gecis: op.clipped,
      not: op.clipped ? 'Çıkış beslemeyi aşamaz, tepeler düzleşir. Kazancı azalt ya da beslemeyi yükselt.' : 'Çıkış iki besleme çizgisi arasında kalıyor, sinyalin biçimi korunuyor.' };
  }
  /* Ekran: SVG'yi günceller. Ölçek 1-2-5 kademelidir; sinyal sığmayınca ya da çok küçülünce kademe değişir, geçiş birkaç karede yumuşak olur.
   * eski verilirse o değerlerin eğrisi kesik çizgiyle ve AYNI ölçekte çizilir; iki eğri her an karşılaştırılabilir. */
  function ekranKur(svg, iste, sakin) {
    var el = {}, olcek = {};
    Array.prototype.forEach.call(svg.querySelectorAll('[data-ps-p]'), function (e) { el[e.getAttribute('data-ps-p')] = e; });
    function yaz(e, t) { if (e.textContent !== t) e.textContent = t; }
    function olc(k, tepe) {
      var o = olcek[k] || (olcek[k] = { v: 0, h: 0 });
      if (!o.h || tepe > o.h * 0.97 || tepe < o.h * 0.3) o.h = kademe(tepe * 1.08);
      o.v = !o.v || sakin.matches || Math.abs(o.h - o.v) < o.h * 0.004 ? o.h : o.v + (o.h - o.v) * 0.24;
      if (o.v !== o.h) iste();
      return o;
    }
    return function (t, val, eski) {
      var y = tepeler(t, val), e = eski && tepeler(t, eski), o = {};
      Object.keys(y).forEach(function (k) { o[k] = olc(k, e ? Math.max(y[k], e[k]) : y[k]); });
      var s = sahne(t, val, o);
      ['a', 'b', 'l1', 'l2'].forEach(function (k) { el[k].setAttribute('d', s[k]); });
      el.iz.setAttribute('d', eski ? sahne(t, eski, o).a : '');
      el.a.classList.toggle('kirp', s.kirp); el.t2.setAttribute('y', s.y2); yaz(el.t1, s.t1); yaz(el.t2, s.t2);
      el.n.style.opacity = s.n ? 1 : 0; if (s.n) el.n.setAttribute('transform', 'translate(' + s.n[0] + ' ' + s.n[1] + ')');
      return s;
    };
  }
  // Bir devrenin ekrana yazdığı ölçüler (ölçek gerekmez); testte ve eğri çizilmeyen yerlerde kullanılır.
  function ekranKurOlcu(t, val) { var y = tepeler(t, val), o = {}; Object.keys(y).forEach(function (k) { o[k] = { v: y[k], h: y[k] }; }); return sahne(t, val, o).m; }
  function svgHTML() {
    return '<svg class="ps-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Canlı osiloskop dalga şekli" data-ps-svg><path class="ps-grid" d="' + gridPath() + '"/>'
      + '<path class="ps-iz" data-ps-p="iz"/><path class="ps-l2" data-ps-p="l1"/><path class="ps-l2" data-ps-p="l2"/><path class="ps-b" data-ps-p="b"/><path class="ps-a" data-ps-p="a"/><circle class="ps-n" r="5" data-ps-p="n"/><text x="8" y="16" data-ps-p="t1"></text><text class="ps-tb" x="8" y="' + (H - 8) + '" data-ps-p="t2"></text></svg>';
  }

  function renderScopeHTML(initialTab) {
    var tab = AYAR[initialTab] ? initialTab : 'buck', no = SEKME.findIndex(function (s) { return s[0] === tab; });
    return '<div class="ps-root" data-ps-root data-ps-active="' + tab + '"><div class="pt-segs" role="tablist" aria-label="Devre seç" style="--n:3;--i:' + no + '"><i aria-hidden="true"></i>'
      + SEKME.map(function (s, k) { return '<button type="button" class="pt-tab' + (k === no ? ' is-active' : '') + '" data-ps-tab="' + s[0] + '" role="tab" aria-selected="' + (k === no) + '" tabindex="' + (k === no ? 0 : -1) + '">' + s[1] + '</button>'; }).join('')
      + '</div><div class="ps-screen">' + svgHTML() + '</div>'
      + '<section class="ps-th" aria-label="Önce tahmin et"><header><b>Önce tahmin et</b><output data-ps-no></output></header><div class="pt-yigin"><p class="ps-soru" data-ps-soru></p><p class="ps-soru gizli" data-ps-cvp aria-live="polite"></p></div><div class="ps-sec">' + YON.map(function (y, k) { return '<button type="button" data-ps-y="' + k + '">' + y + '</button>'; }).join('') + '</div><button type="button" class="ps-son" data-ps-son disabled>Sonraki soru</button></section>'
      + '<div class="pt-yigin">' + SEKME.map(function (s) {
        var on = s[0] === tab;
        return '<div class="pt-panel ps-ctrls' + (on ? ' is-active' : '') + '" data-ps-ctrl="' + s[0] + '"' + (on ? '' : ' inert') + '><dl class="ps-metrics iki">' + OLCU[s[0]].map(function (o) { return '<div><dt>' + o[1] + '</dt><dd data-ps-m="' + o[0] + '"></dd></div>'; }).join('') + '</dl><p class="ps-not" data-ps-not></p>'
          + AYAR[s[0]].map(function (a) { return '<label class="ps-sl"><span>' + a[1] + '</span><b data-ps-v="' + a[0] + '"></b><input type="range" min="' + a[2] + '" max="' + a[3] + '" step="' + a[4] + '" value="' + a[5] + '" data-ps-in="' + a[0] + '"></label>'; }).join('') + '</div>';
      }).join('') + '</div></div>';
  }

  function bindScope(container, opts) {
    if (!container) return;
    var UI = root.PirilTools, rootEl = container.querySelector('[data-ps-root]') || container, buzz = (opts && opts.buzz) || function () {};
    var active = rootEl.getAttribute('data-ps-active') || 'buck', el = {}, val = {}, bekler = 0, durum = {}, eski = null;
    var sakin = root.matchMedia ? root.matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
    Array.prototype.forEach.call(rootEl.querySelectorAll('[data-ps-m],[data-ps-v]'), function (e) { el[e.getAttribute('data-ps-m') || e.getAttribute('data-ps-v')] = e; });
    function yaz(k, t) { if (el[k].textContent !== t) el[k].textContent = t; }
    function not(t) { var n = rootEl.querySelector('[data-ps-ctrl="' + active + '"] [data-ps-not]'); if (n.textContent !== t) n.textContent = t; }
    function gecti(k, v) { if (durum[k] !== undefined && durum[k] !== v) buzz('select'); durum[k] = v; } // anlamlı geçişte tek tık

    function draw() {
      bekler = 0;
      if (!rootEl.isConnected) return;
      var s = ekran(active, val, eski);
      Object.keys(s.m).forEach(function (k) { yaz(k, s.m[k]); });
      if (s.gecis !== undefined) gecti(active, s.gecis);
      not(s.not);
    }
    function iste() { if (!bekler) bekler = requestAnimationFrame(draw); }
    var ekran = ekranKur(rootEl.querySelector('[data-ps-svg]'), iste, sakin);

    Object.keys(AYAR).forEach(function (t) {
      AYAR[t].forEach(function (a) {
        var i = rootEl.querySelector('[data-ps-in="' + a[0] + '"]');
        function al() { val[a[0]] = +i.value; var m = (a[8] || '') + yazi(val[a[0]], a[6]) + a[7]; yaz(a[0], m); i.setAttribute('aria-valuetext', m); UI.dolgu(i); }
        i.addEventListener('input', function () { al(); iste(); }); al();
      });
    });
    /* ---------- Tahmin: cevap verilince kaydırıcı kendi yürür, eski eğri kesik çizgi olarak kalır. ---------- */
    var bul = function (q) { return rootEl.querySelector(q); }, sira = { buck: 0, rc: 0, opamp: 0 }, yurur = 0, dugme = rootEl.querySelectorAll('[data-ps-y]');
    function koy(k, v) { var i = bul('[data-ps-in="' + k + '"]'); i.value = v; i.dispatchEvent(new Event('input')); }
    function temizle() { cancelAnimationFrame(yurur); if (eski) { eski = null; iste(); } Array.prototype.forEach.call(rootEl.querySelectorAll('.ps-metrics .bak'), function (x) { x.classList.remove('bak'); }); }
    function sor() {
      var L = TAHMIN[active], q = L[sira[active]];
      temizle();
      bul('[data-ps-no]').textContent = (sira[active] + 1) + ' / ' + L.length;
      bul('[data-ps-soru]').textContent = q.q; bul('[data-ps-soru]').classList.remove('gizli'); bul('[data-ps-cvp]').classList.add('gizli'); bul('[data-ps-cvp]').textContent = '';
      Array.prototype.forEach.call(dugme, function (b) { b.disabled = false; b.className = ''; }); bul('[data-ps-son]').disabled = true;
    }
    function cevap(n) {
      var q = TAHMIN[active][sira[active]], son = bul('[data-ps-son]'), t0 = 0, a = q.s[q.k], dogru = n === q.d;
      Object.keys(q.s).forEach(function (k) { koy(k, q.s[k]); }); eski = Object.assign({}, val); if (bekler) cancelAnimationFrame(bekler); draw();
      Array.prototype.forEach.call(dugme, function (b, k) { b.disabled = true; b.className = k === q.d ? 'iyi' : k === n ? 'kotu' : ''; });
      buzz(dogru ? 'correct' : 'wrong');
      bul('[data-ps-soru]').classList.add('gizli'); bul('[data-ps-cvp]').classList.remove('gizli');
      bul('[data-ps-cvp]').textContent = (dogru ? 'Doğru. ' : 'Cevap: ' + YON[q.d].toLocaleLowerCase('tr') + '. ') + q.e;
      el[q.m].parentNode.classList.add('bak'); son.disabled = false;
      if (sakin.matches) return koy(q.k, q.b);
      yurur = requestAnimationFrame(function f(now) { if (!rootEl.isConnected) return; t0 = t0 || now; var u = Math.min(1, (now - t0) / 1100), y = u * u * (3 - 2 * u); koy(q.k, a + (q.b - a) * y); if (u < 1) yurur = requestAnimationFrame(f); });
    }
    Array.prototype.forEach.call(dugme, function (b) { b.onclick = function () { cevap(+b.getAttribute('data-ps-y')); }; });
    bul('[data-ps-son]').onclick = function () { sira[active] = (sira[active] + 1) % TAHMIN[active].length; buzz('select'); sor(); };
    // Kullanıcı kaydırıcıyı eline alınca gösteri durur, eski iz silinir.
    rootEl.addEventListener('pointerdown', function (e) { if (e.target.matches('[data-ps-in]')) temizle(); });

    UI.sekmele(rootEl, 'data-ps-tab', function (t) {
      active = t; buzz('select');
      Array.prototype.forEach.call(rootEl.querySelectorAll('[data-ps-ctrl]'), function (c) { UI.goster(c, c.getAttribute('data-ps-ctrl') === t); });
      sor(); draw();
    });
    sor(); draw();
  }

  var api = { calcBuck: calcBuck, calcRcStep: calcRcStep, calcOpAmpClip: calcOpAmpClip, renderScopeHTML: renderScopeHTML, bindScope: bindScope, TAHMIN: TAHMIN, YON: YON, AYAR: AYAR, OLCU: OLCU, svgHTML: svgHTML, ekranKur: ekranKur, ekranKurOlcu: ekranKurOlcu, yazi: yazi, DEVRE: DEVRE, yol: yol, sure: sure, W: W, H: H };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilScope = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this)));
